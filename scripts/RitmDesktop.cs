using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Windows.Forms;

class RitmDesktop {
    const int Port = 47839;
    const string Host = "127.0.0.1:47839";
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;

    static void Serve(object client) {
        using (var socket = (TcpClient)client) {
            try {
                socket.ReceiveTimeout = 4000;
                socket.SendTimeout = 4000;
                using (var stream = socket.GetStream()) {
                    var header = new StringBuilder();
                    while (header.Length < 16384) {
                        int c = stream.ReadByte();
                        if (c < 0) return;
                        header.Append((char)c);
                        if (c == 10 && header.Length >= 4 && header.ToString(header.Length-4,4) == "\r\n\r\n") break;
                    }
                    string request = header.ToString();
                    if (!request.EndsWith("\r\n\r\n") || request.IndexOf("\r\nHost: " + Host + "\r\n", StringComparison.OrdinalIgnoreCase)<0) return;
                    bool home = request.StartsWith("GET / HTTP/1.") || request.StartsWith("GET /index.html HTTP/1.");
                    byte[] body = home ? File.ReadAllBytes(Path.Combine(Root,"index.html")) : new byte[0];
                    string response = "HTTP/1.1 " + (home ? "200 OK" : "404 Not Found") +
                        "\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: "+body.Length+
                        "\r\nCache-Control: no-store\r\nX-Frame-Options: DENY\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n";
                    byte[] bytes = Encoding.ASCII.GetBytes(response);
                    stream.Write(bytes,0,bytes.Length);
                    stream.Write(body,0,body.Length);
                }
            } catch (IOException) {} catch (SocketException) {}
        }
    }

    [STAThread]
    static void Main(string[] args) {
        var server = new TcpListener(IPAddress.Loopback,Port);
        bool test = args.Length==1 && args[0]=="--test";
        try {
            if (!File.Exists(Path.Combine(Root,"index.html"))) throw new Exception("Не найден index.html рядом с Ритмом.");
            server.ExclusiveAddressUse = true;
            server.Start(16);
            var listener = new Thread(delegate(){
                try { while(true) ThreadPool.QueueUserWorkItem(Serve,server.AcceptTcpClient()); }
                catch(SocketException) {} catch(ObjectDisposedException) {} catch(InvalidOperationException) {}
            });
            listener.IsBackground=true;
            listener.Start();
            if (test) { Thread.Sleep(12000); return; }
            string edge=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),@"Microsoft\Edge\Application\msedge.exe");
            string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Ritm","EdgeProfile");
            string options="--user-data-dir=\""+profile+"\" --no-first-run --disable-background-mode --app=http://"+Host+"/";
            using (var browser=Process.Start(new ProcessStartInfo(edge,options){UseShellExecute=false})) {
                browser.WaitForExit();
            }
        } catch(Exception e) {
            if(!test) MessageBox.Show(e is SocketException ? "Порт 47839 занят. Проверьте, открыт ли уже «Ритм»." : e.Message,"Ритм");
            Environment.ExitCode=1;
        } finally { server.Stop(); }
    }
}
