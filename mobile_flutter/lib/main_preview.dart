import 'package:device_preview/device_preview.dart';
import 'package:flutter/material.dart';
import 'main.dart';

/// Visor interactivo oficial de LOCALCHECK para Android e iPhone dentro de VS Code.
/// Permite alternar en 1 clic entre iPhone (iOS) y Samsung / Pixel (Android),
/// probar áreas seguras, cumplimiento iOS sin cobros externos no-IAP y flujo real conectado a API.
void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(
    DevicePreview(
      enabled: true,
      defaultDevice: Devices.ios.iPhone13ProMax,
      availableLocales: const [Locale('es', 'CL')],
      devices: Devices.all,
      tools: const [
        ...DevicePreview.defaultTools,
      ],
      builder: (context) => LocalCheckApp(
        previewLocale: DevicePreview.locale(context),
        previewBuilder: DevicePreview.appBuilder,
      ),
    ),
  );
}
