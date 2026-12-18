using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;
using System.Windows.Forms;

// Compiled locally with the .NET Framework compiler included with Windows.
static class Atlas
{
    const string Title = "Атлас";

    static void Install(string node)
    {
        var desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        var path = Path.Combine(desktop, Title + ".lnk");
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        var link = shell.CreateShortcut(path);
        if (File.Exists(path) && !String.Equals(link.TargetPath, Application.ExecutablePath, StringComparison.OrdinalIgnoreCase))
            throw new IOException("Ярлык «Атлас» уже существует и ведёт к другому приложению.");
        link.TargetPath = Application.ExecutablePath;
        link.Arguments = "\"" + node + "\"";
        link.WorkingDirectory = Path.GetDirectoryName(Application.StartupPath);
        link.Description = "Запустить локальный Атлас";
        link.Save();
    }

    [STAThread]
    static int Main(string[] args)
    {
        try
        {
            if (args.Length == 2 && args[0] == "--install")
            {
                Install(args[1]);
                return 0;
            }
            bool first;
            using (var instance = new Mutex(true, @"Local\MyGameSite.Atlas.Desktop", out first))
            {
                if (!first)
                {
                    dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
                    if (shell.AppActivate(Title) || shell.AppActivate("Atlas")) return 0;
                    // A shortcut click just after the last window closes can race
                    // the server's grace period for reloading a page.
                    try { if (!instance.WaitOne(5000)) return 0; }
                    catch (AbandonedMutexException) { /* The previous launcher exited. */ }
                }
                try { Run(args); }
                finally { instance.ReleaseMutex(); }
            }
            return 0;
        }
        catch (Exception e)
        {
            if (args.Length > 0 && args[0] == "--install") Console.Error.WriteLine(e.Message);
            else MessageBox.Show("Не удалось запустить Атлас.\n" + e.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    static void Run(string[] args)
    {
        var node = args.Length == 1 ? args[0] : "node.exe";
        var command = new ProcessStartInfo(node, "desktop.mjs") {
            WorkingDirectory = Application.StartupPath, UseShellExecute = false,
            CreateNoWindow = true, RedirectStandardError = true, StandardErrorEncoding = Encoding.UTF8
        };
        using (var process = Process.Start(command))
        {
            var error = process.StandardError.ReadToEnd();
            process.WaitForExit();
            if (process.ExitCode != 0) throw new Exception(error);
        }
    }
}
