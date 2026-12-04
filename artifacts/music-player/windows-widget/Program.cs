using System.Runtime.InteropServices;
using COM;
using Splayer.WindowsWidget;
using WinRT;

namespace Splayer.WindowsWidgetHost;

internal static class Program
{
    private static readonly Guid ProviderClsid = new("0BEBB0E7-4E71-4A53-95D3-9F7F3E8C2D51");

    [DllImport("ole32.dll")]
    private static extern int CoRegisterClassObject(
        [MarshalAs(UnmanagedType.LPStruct)] Guid rclsid,
        [MarshalAs(UnmanagedType.IUnknown)] object pUnk,
        uint dwClsContext,
        uint flags,
        out uint lpdwRegister);

    [DllImport("ole32.dll")]
    private static extern int CoRevokeClassObject(uint dwRegister);

    [STAThread]
    private static void Main()
    {
        ComWrappersSupport.InitializeComWrappers();
        var factory = new WidgetProviderFactory<WidgetProvider>();
        Marshal.ThrowExceptionForHR(CoRegisterClassObject(ProviderClsid, factory, 0x4, 0x1, out var cookie));

        try
        {
            WidgetProvider.RunUntilNoWidgets();
        }
        finally
        {
            var result = CoRevokeClassObject(cookie);
            if (result < 0)
                System.Diagnostics.Trace.TraceError($"CoRevokeClassObject failed: 0x{result:X8}");
            GC.KeepAlive(factory);
        }
    }
}
