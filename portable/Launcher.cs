using System;
using System.Diagnostics;
using System.Drawing;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("Cover Maker")]
[assembly: AssemblyDescription("Editor portátil de capas de jogos")]
[assembly: AssemblyVersion("0.1.1.0")]
[assembly: AssemblyFileVersion("0.1.1.0")]

internal static class Launcher
{
    [STAThread]
    private static void Main()
    {
        try
        {
            using (var server = new LocalWebServer())
            using (var context = new ApplicationContext())
            using (var menu = new ContextMenuStrip())
            using (var tray = new NotifyIcon())
            {
                menu.Items.Add("Abrir editor", null, (sender, args) => OpenEditor(server.Url));
                menu.Items.Add("Sair", null, (sender, args) => context.ExitThread());
                tray.Icon = SystemIcons.Application;
                tray.Text = "Cover Maker";
                tray.ContextMenuStrip = menu;
                tray.DoubleClick += (sender, args) => OpenEditor(server.Url);
                tray.Visible = true;
                OpenEditor(server.Url);
                Application.Run(context);
                tray.Visible = false;
            }
        }
        catch (Exception error)
        {
            ShowError(error);
        }
    }

    private static void OpenEditor(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch (Exception error)
        {
            ShowError(error);
        }
    }

    private static void ShowError(Exception error)
    {
        MessageBox.Show("Não foi possível abrir o Cover Maker.\n\n" + error.Message,
            "Cover Maker", MessageBoxButtons.OK, MessageBoxIcon.Error);
    }
}
