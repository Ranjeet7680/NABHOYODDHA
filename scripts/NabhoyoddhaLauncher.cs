using System;
using System.Diagnostics;
using System.IO;

namespace NabhoyoddhaLauncher
{
    internal static class Program
    {
        [STAThread]
        private static void Main()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string scriptPath = Path.Combine(baseDir, "scripts", "launch-desktop.ps1");
            if (!File.Exists(scriptPath))
            {
                scriptPath = @"c:\Users\Victus\OneDrive\Desktop\NABHOYODDHA\scripts\launch-desktop.ps1";
            }

            var psi = new ProcessStartInfo
            {
                FileName = "powershell.exe",
                Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + scriptPath + "\"",
                WorkingDirectory = Path.GetDirectoryName(Path.GetDirectoryName(scriptPath)) ?? baseDir,
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden
            };
            Process.Start(psi);
        }
    }
}
