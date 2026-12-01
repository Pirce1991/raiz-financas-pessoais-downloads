using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Text;
using System.Threading;
using System.Windows.Forms;

internal sealed class RaizTray : ApplicationContext
{
    private readonly NotifyIcon tray;
    private readonly Process server;
    private const string Address = "http://127.0.0.1:3025";
    private const string ProfileName = "ComecarDoZero";
    private const string DefaultDataFolder = "Raiz-Dados-Iniciais";

    private RaizTray(Process process)
    {
        server = process;
        var menu = new ContextMenuStrip();
        menu.Items.Add("Abrir Raiz", null, (s, e) => OpenApp());
        menu.Items.Add("Fechar Raiz", null, (s, e) => ExitThread());
        tray = new NotifyIcon
        {
            Icon = SystemIcons.Application,
            Text = "Raiz - finanças locais",
            ContextMenuStrip = menu,
            Visible = true
        };
        tray.DoubleClick += (s, e) => OpenApp();
        OpenAppWhenReady();
    }

    private static string ConfigureDataFolder(ProcessStartInfo startInfo)
    {
        var localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        var configDirectory = Path.Combine(localAppData, "RaizLocal", ProfileName);
        var configPath = Path.Combine(configDirectory, "storage-directory.txt");
        Directory.CreateDirectory(configDirectory);
        string dataDirectory;
        if (File.Exists(configPath)) dataDirectory = File.ReadAllText(configPath, Encoding.UTF8).Trim();
        else dataDirectory = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), DefaultDataFolder);
        if (String.IsNullOrWhiteSpace(dataDirectory)) dataDirectory = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), DefaultDataFolder);
        Directory.CreateDirectory(dataDirectory);
        if (!File.Exists(configPath)) File.WriteAllText(configPath, dataDirectory, new UTF8Encoding(false));
        startInfo.EnvironmentVariables["RAIZ_STORAGE_DIR"] = dataDirectory;
        startInfo.EnvironmentVariables["RAIZ_STORAGE_CONFIG"] = configPath;
        return dataDirectory;
    }

    private void OpenAppWhenReady()
    {
        for (int i = 0; i < 50; i++)
        {
            if (server.HasExited) break;
            try
            {
                var request = WebRequest.Create(Address);
                request.Timeout = 400;
                using (request.GetResponse()) { OpenApp(); return; }
            }
            catch { Thread.Sleep(300); }
        }
        MessageBox.Show("Nao foi possivel iniciar o Raiz. Verifique se a porta local esta livre.", "Raiz", MessageBoxButtons.OK, MessageBoxIcon.Error);
        ExitThread();
    }

    private static void OpenApp()
    {
        try { Process.Start(new ProcessStartInfo(Address) { UseShellExecute = true }); }
        catch (Exception error) { MessageBox.Show(error.Message, "Raiz", MessageBoxButtons.OK, MessageBoxIcon.Error); }
    }

    protected override void ExitThreadCore()
    {
        tray.Visible = false;
        tray.Dispose();
        try { if (!server.HasExited) server.Kill(); } catch { }
        base.ExitThreadCore();
    }

    [STAThread]
    private static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        var root = AppDomain.CurrentDomain.BaseDirectory;
        var node = Path.Combine(root, "runtime", "node.exe");
        var script = Path.Combine(root, "local-server.js");
        if (!File.Exists(node) || !File.Exists(script))
        {
            MessageBox.Show("Arquivos do Raiz nao encontrados. Extraia a pasta completa antes de abrir.", "Raiz", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        try
        {
            var startInfo = new ProcessStartInfo(node, "\"" + script + "\"")
            {
                WorkingDirectory = root,
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden
            };
            ConfigureDataFolder(startInfo);
            var process = Process.Start(startInfo);
            if (process == null) throw new Exception("O servidor local nao iniciou.");
            Application.Run(new RaizTray(process));
        }
        catch (Exception error)
        {
            MessageBox.Show(error.Message, "Raiz", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
