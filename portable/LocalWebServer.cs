using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;

internal sealed class LocalWebServer : IDisposable
{
    private readonly Assembly assembly = Assembly.GetExecutingAssembly();
    private readonly Dictionary<string, string> files = new Dictionary<string, string>(StringComparer.Ordinal);
    private readonly TcpListener listener = new TcpListener(IPAddress.Loopback, 0);
    private readonly SemaphoreSlim connections = new SemaphoreSlim(16);
    private readonly string host;
    internal string Url { get; private set; }

    internal LocalWebServer()
    {
        const string prefix = "Editor/";
        foreach (string resource in assembly.GetManifestResourceNames())
        {
            if (resource.StartsWith(prefix, StringComparison.Ordinal))
                files.Add("/" + resource.Substring(prefix.Length), resource);
        }
        listener.Start();
        host = "127.0.0.1:" + ((IPEndPoint)listener.LocalEndpoint).Port.ToString(CultureInfo.InvariantCulture);
        Url = "http://" + host + "/";
        new Thread(AcceptConnections) { IsBackground = true }.Start();
    }

    private void AcceptConnections()
    {
        try
        {
            while (true)
            {
                TcpClient client = listener.AcceptTcpClient();
                if (connections.Wait(0))
                    ThreadPool.QueueUserWorkItem(_ => Respond(client));
                else
                    client.Close();
            }
        }
        catch (SocketException) { }
        catch (InvalidOperationException) { }
    }

    private void Respond(TcpClient client)
    {
        using (client)
        {
            try
            {
                client.ReceiveTimeout = 2000;
                client.SendTimeout = 2000;
                NetworkStream stream = client.GetStream();
                string header = ReadHeader(new BufferedStream(stream));
                if (header == null) return;
                string[] lines = header.Split(new[] { "\r\n" }, StringSplitOptions.None);
                string[] request = lines[0].Split(' ');
                if (request.Length != 3 || !HasLocalHost(lines))
                {
                    WriteHeaders(stream, "400 Bad Request", "text/plain", 0);
                    return;
                }
                if (request[0] != "GET" && request[0] != "HEAD")
                {
                    WriteHeaders(stream, "405 Method Not Allowed", "text/plain", 0);
                    return;
                }
                string path = request[1].Split('?')[0];
                if (path == "/") path = "/index.html";
                string resource;
                if (!files.TryGetValue(path, out resource))
                {
                    WriteHeaders(stream, "404 Not Found", "text/plain", 0);
                    return;
                }
                using (Stream body = assembly.GetManifestResourceStream(resource))
                {
                    WriteHeaders(stream, "200 OK", ContentType(path), body.Length);
                    if (request[0] == "GET") body.CopyTo(stream);
                }
            }
            catch (IOException) { }
            catch (SocketException) { }
            finally { connections.Release(); }
        }
    }

    private bool HasLocalHost(string[] lines)
    {
        string value = null;
        for (int index = 1; index < lines.Length; index++)
        {
            if (!lines[index].StartsWith("Host:", StringComparison.OrdinalIgnoreCase)) continue;
            if (value != null) return false;
            value = lines[index].Substring(5).Trim();
        }
        return value == host;
    }

    private static string ReadHeader(Stream reader)
    {
        var bytes = new byte[8192];
        for (int i = 0; i < bytes.Length; i++)
        {
            int value = reader.ReadByte();
            if (value < 0) return null;
            bytes[i] = (byte)value;
            if (i >= 3 && bytes[i - 3] == 13 && bytes[i - 2] == 10 && bytes[i - 1] == 13 && bytes[i] == 10)
                return Encoding.ASCII.GetString(bytes, 0, i + 1);
        }
        return null;
    }

    private static void WriteHeaders(Stream stream, string status, string type, long length)
    {
        byte[] headers = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + "\r\nContent-Type: " + type
            + "\r\nContent-Length: " + length.ToString(CultureInfo.InvariantCulture)
            + "\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n");
        stream.Write(headers, 0, headers.Length);
    }

    private static string ContentType(string path)
    {
        switch (Path.GetExtension(path))
        {
            case ".html": return "text/html; charset=utf-8";
            case ".js": return "text/javascript; charset=utf-8";
            case ".css": return "text/css; charset=utf-8";
            case ".png": return "image/png";
            case ".otf": return "font/otf";
            default: return "application/octet-stream";
        }
    }

    public void Dispose()
    {
        listener.Stop();
    }
}
