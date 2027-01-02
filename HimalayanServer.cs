using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Diagnostics;

class HimalayanServer {
    class Rider {
        public string id, token, room;
        public int bike;
        public double d, off, speed, heading, lean, wheelAngle;
        public DateTime updated = DateTime.UtcNow;
    }
    static readonly object Gate = new object();
    static readonly Dictionary<string, Dictionary<string, Rider>> Rooms = new Dictionary<string, Dictionary<string, Rider>>();
    static readonly Dictionary<string, Rider> Sessions = new Dictionary<string, Rider>();
    static readonly HashSet<string> Files = new HashSet<string>(StringComparer.OrdinalIgnoreCase) {
        "index.html", "style.css", "game.js", "atmosphere.js", "detail.js", "models.js",
        "world.js", "physics.js", "engine.js", "speedfx.js", "cockpit.js", "features.js", "ride.js"
    };
    static string Root = AppDomain.CurrentDomain.BaseDirectory;
    static string Json(object value) { return new JavaScriptSerializer().Serialize(value); }
    static string RandomHex(int bytes) {
        byte[] data = new byte[bytes];
        using (RandomNumberGenerator rng = RandomNumberGenerator.Create()) rng.GetBytes(data);
        return BitConverter.ToString(data).Replace("-", "").ToLowerInvariant();
    }
    static string NewCode() {
        const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        string code;
        do {
            byte[] data = new byte[6];
            using (RandomNumberGenerator rng = RandomNumberGenerator.Create()) rng.GetBytes(data);
            char[] chars = new char[6];
            for (int i = 0; i < 6; i++) chars[i] = alphabet[data[i] % alphabet.Length];
            code = new string(chars);
        } while (Rooms.ContainsKey(code));
        return code;
    }
    static double Number(Dictionary<string, object> data, string key, double fallback) {
        object value; double result;
        if (data.TryGetValue(key, out value) && value != null &&
            Double.TryParse(Convert.ToString(value, System.Globalization.CultureInfo.InvariantCulture),
                System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out result) &&
            !Double.IsNaN(result) && !Double.IsInfinity(result)) return result;
        return fallback;
    }
    static string Str(Dictionary<string, object> data, string key) {
        object value; return data.TryGetValue(key, out value) && value != null ? Convert.ToString(value) : "";
    }
    static double Clamp(double v, double min, double max) { return Math.Max(min, Math.Min(max, v)); }
    static void Remove(string token) {
        Rider rider;
        if (!Sessions.TryGetValue(token, out rider)) return;
        Sessions.Remove(token);
        Dictionary<string, Rider> room;
        if (Rooms.TryGetValue(rider.room, out room)) {
            room.Remove(token);
            if (room.Count == 0) Rooms.Remove(rider.room);
        }
    }
    static object AddRider(string code, int bike, double start) {
        Dictionary<string, Rider> room = Rooms[code];
        Rider first = null;
        foreach (Rider r in room.Values) { first = r; break; }
        Rider p = new Rider();
        p.id = RandomHex(6); p.token = RandomHex(24); p.room = code; p.bike = bike == 410 ? 410 : 450;
        p.d = first == null ? Clamp(start, 0, 24000) : Math.Max(0, first.d - 5);
        p.off = first == null ? 0 : (room.Count % 2 == 1 ? 1.7 : -1.7);
        room.Add(p.token, p); Sessions.Add(p.token, p);
        return new { code = code, token = p.token, d = p.d, off = p.off };
    }
    static void Reply(NetworkStream stream, int status, string type, byte[] body) {
        string reason = status == 200 ? "OK" : status == 404 ? "Not Found" : status == 409 ? "Conflict" : "Bad Request";
        byte[] header = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + " " + reason + "\r\nContent-Type: " + type +
            "\r\nContent-Length: " + body.Length + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n");
        stream.Write(header, 0, header.Length); stream.Write(body, 0, body.Length);
    }
    static void JsonReply(NetworkStream stream, int status, object data) {
        Reply(stream, status, "application/json; charset=utf-8", Encoding.UTF8.GetBytes(Json(data)));
    }
    static string ReadLine(NetworkStream stream, int max) {
        List<byte> bytes = new List<byte>();
        while (bytes.Count < max) {
            int c = stream.ReadByte();
            if (c < 0) throw new EndOfStreamException();
            if (c == 10) return Encoding.ASCII.GetString(bytes.ToArray()).TrimEnd('\r');
            bytes.Add((byte)c);
        }
        throw new IOException("Header too large");
    }
    static void Events(NetworkStream stream, string token) {
        lock (Gate) {
            if (!Sessions.ContainsKey(token)) { JsonReply(stream, 404, new { error = "Room session expired" }); return; }
        }
        byte[] header = Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-cache\r\nConnection: close\r\nX-Accel-Buffering: no\r\n\r\n: connected\n\n");
        stream.Write(header, 0, header.Length);
        while (true) {
            string json;
            lock (Gate) {
                Rider self;
                if (!Sessions.TryGetValue(token, out self)) return;
                List<object> others = new List<object>();
                foreach (Rider p in Rooms[self.room].Values) if (p.token != token)
                    others.Add(new { id = p.id, bike = p.bike, d = p.d, off = p.off, speed = p.speed,
                        heading = p.heading, lean = p.lean, wheelAngle = p.wheelAngle });
                json = Json(others);
            }
            byte[] message = Encoding.UTF8.GetBytes("data: " + json + "\n\n");
            stream.Write(message, 0, message.Length); stream.Flush(); Thread.Sleep(100);
        }
    }
    static void Handle(TcpClient client) {
        using (client) {
            try {
                client.ReceiveTimeout = 10000; client.SendTimeout = 10000;
                NetworkStream stream = client.GetStream();
                string[] request = ReadLine(stream, 8192).Split(' ');
                if (request.Length < 2) return;
                int length = 0, total = 0;
                while (true) {
                    string line = ReadLine(stream, 8192); total += line.Length;
                    if (total > 32768) return;
                    if (line.Length == 0) break;
                    if (line.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase))
                        Int32.TryParse(line.Substring(15).Trim(), out length);
                }
                if (length < 0 || length > 4096) { JsonReply(stream, 400, new { error = "Request too large" }); return; }
                Uri url = new Uri("http://localhost" + request[1]);
                string path = url.AbsolutePath;
                if (request[0] == "GET" && path == "/api/events") {
                    string token = "";
                    foreach (string part in url.Query.TrimStart('?').Split('&'))
                        if (part.StartsWith("token=")) token = Uri.UnescapeDataString(part.Substring(6));
                    Events(stream, token); return;
                }
                if (request[0] == "POST" && path.StartsWith("/api/")) {
                    byte[] bytes = new byte[length]; int read = 0;
                    while (read < length) { int n = stream.Read(bytes, read, length - read); if (n == 0) return; read += n; }
                    Dictionary<string, object> data = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(Encoding.UTF8.GetString(bytes));
                    if (data == null) data = new Dictionary<string, object>();
                    lock (Gate) {
                        if (path == "/api/create") {
                            string code = NewCode(); Rooms.Add(code, new Dictionary<string, Rider>());
                            JsonReply(stream, 200, AddRider(code, (int)Number(data, "bike", 450), Number(data, "d", 0))); return;
                        }
                        if (path == "/api/join") {
                            string code = Str(data, "code").ToUpperInvariant();
                            if (!Rooms.ContainsKey(code)) { JsonReply(stream, 404, new { error = "Ride code not found" }); return; }
                            if (Rooms[code].Count >= 2) { JsonReply(stream, 409, new { error = "This ride already has two riders" }); return; }
                            JsonReply(stream, 200, AddRider(code, (int)Number(data, "bike", 450), 0)); return;
                        }
                        string token = Str(data, "token");
                        if (path == "/api/leave") { Remove(token); JsonReply(stream, 200, new { ok = true }); return; }
                        Rider p;
                        if (path == "/api/state" && Sessions.TryGetValue(token, out p)) {
                            p.d = Clamp(Number(data, "d", p.d), 0, 24000);
                            p.off = Clamp(Number(data, "off", p.off), -18, 18);
                            p.speed = Clamp(Number(data, "speed", p.speed), 0, 40);
                            p.heading = Clamp(Number(data, "heading", p.heading), -Math.PI, Math.PI);
                            p.lean = Clamp(Number(data, "lean", p.lean), -.95, .95);
                            double w = Number(data, "wheelAngle", p.wheelAngle);
                            p.wheelAngle = Math.Atan2(Math.Sin(w), Math.Cos(w));
                            p.bike = Number(data, "bike", p.bike) == 410 ? 410 : 450;
                            p.updated = DateTime.UtcNow; JsonReply(stream, 200, new { ok = true }); return;
                        }
                        JsonReply(stream, 404, new { error = "Session or endpoint not found" }); return;
                    }
                }
                string file = path == "/" ? "index.html" : path.TrimStart('/');
                if (request[0] == "GET" && Files.Contains(file) && File.Exists(Path.Combine(Root, file))) {
                    string type = file.EndsWith(".html") ? "text/html" : file.EndsWith(".css") ? "text/css" : "text/javascript";
                    Reply(stream, 200, type + "; charset=utf-8", File.ReadAllBytes(Path.Combine(Root, file))); return;
                }
                JsonReply(stream, 404, new { error = "Not found" });
            } catch (Exception) { /* A browser may close a request or event stream. */ }
        }
    }
    static void Main(string[] args) {
        int port = 8080; bool browser = true; IPAddress address = IPAddress.Any;
        foreach (string arg in args) {
            if (arg == "--no-browser") browser = false;
            else if (arg.StartsWith("--port=")) port = Int32.Parse(arg.Substring(7));
            else if (arg.StartsWith("--bind=")) address = IPAddress.Parse(arg.Substring(7));
            else if (arg == "--local") address = IPAddress.Loopback;
        }
        if (port < 1 || port > 65535) {
            Console.WriteLine("The port must be between 1 and 65535."); Environment.ExitCode = 1; return;
        }
        TcpListener listener = null;
        int firstPort = port;
        for (; port <= Math.Min(65535, firstPort + 19); port++) {
            TcpListener candidate = new TcpListener(address, port);
            try {
                candidate.Server.ExclusiveAddressUse = true;
                candidate.Start(); listener = candidate; break;
            } catch (SocketException e) {
                candidate.Stop();
                if (e.SocketErrorCode != SocketError.AddressAlreadyInUse && e.SocketErrorCode != SocketError.AccessDenied) {
                    Console.WriteLine("Could not start on port " + port + ": " + e.Message);
                    Environment.ExitCode = 1; return;
                }
                Console.WriteLine("Port " + port + " is unavailable. Trying the next port.");
            }
        }
        if (listener == null) {
            Console.WriteLine("No available port found near " + firstPort + "."); Environment.ExitCode = 1; return;
        }
        Console.WriteLine("Himalayan Expeditions server is running at http://localhost:" + port);
        Console.WriteLine("Keep this window open while playing. Press Ctrl+C to stop.");
        if (browser) try { Process.Start("http://localhost:" + port); } catch (Exception) { }
        Timer cleanup = new Timer(delegate {
            lock (Gate) {
                List<string> expired = new List<string>();
                foreach (KeyValuePair<string, Rider> item in Sessions)
                    if ((DateTime.UtcNow - item.Value.updated).TotalSeconds > 30) expired.Add(item.Key);
                foreach (string token in expired) Remove(token);
            }
        }, null, 10000, 10000);
        while (true) {
            TcpClient client = listener.AcceptTcpClient();
            ThreadPool.QueueUserWorkItem(delegate(object c) { Handle((TcpClient)c); }, client);
        }
    }
}
