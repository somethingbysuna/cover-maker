using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("Cover Maker")]
[assembly: AssemblyDescription("Editor portátil de capas de jogos")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]

internal static class Launcher
{
    [STAThread]
    private static void Main()
    {
        try
        {
            string directory = Path.Combine(Path.GetTempPath(), "CoverMaker", "0.1");
            string url = new Uri(ExtractEditor(directory)).AbsoluteUri;
            string edge = new[] { "ProgramFiles(x86)", "ProgramFiles", "LocalAppData" }
                .Select(Environment.GetEnvironmentVariable)
                .Where(path => !String.IsNullOrEmpty(path))
                .Select(path => Path.Combine(path, @"Microsoft\Edge\Application\msedge.exe"))
                .FirstOrDefault(File.Exists);
            Process.Start(edge == null
                ? new ProcessStartInfo(url) { UseShellExecute = true }
                : new ProcessStartInfo(edge, "--app=\"" + url + "\"") { UseShellExecute = false });
        }
        catch (Exception error)
        {
            MessageBox.Show("Não foi possível abrir o Cover Maker.\n\n" + error.Message,
                "Cover Maker", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    internal static string ExtractEditor(string directory)
    {
        Assembly assembly = Assembly.GetExecutingAssembly();
        const string prefix = "Editor/";
        foreach (string name in assembly.GetManifestResourceNames())
        {
            if (!name.StartsWith(prefix, StringComparison.Ordinal)) continue;
            string path = Path.Combine(directory, name.Substring(prefix.Length).Replace('/', Path.DirectorySeparatorChar));
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            byte[] content;
            using (Stream resource = assembly.GetManifestResourceStream(name))
            using (var buffer = new MemoryStream())
            {
                resource.CopyTo(buffer);
                content = buffer.ToArray();
            }
            if (File.Exists(path) && File.ReadAllBytes(path).SequenceEqual(content)) continue;

            string temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                File.WriteAllBytes(temporary, content);
                if (File.Exists(path)) File.Replace(temporary, path, null);
                else File.Move(temporary, path);
            }
            catch (IOException)
            {
                if (!File.Exists(path) || !File.ReadAllBytes(path).SequenceEqual(content)) throw;
            }
            finally
            {
                File.Delete(temporary);
            }
        }
        return Path.Combine(directory, "index.html");
    }
}
