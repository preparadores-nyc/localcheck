import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:localcheck_app/main.dart';

void main() {
  testWidgets('LOCALCHECK 2-choice native portal renders cleanly', (WidgetTester tester) async {
    await tester.pumpWidget(const LocalCheckApp(showSplash: false));
    await tester.pump(const Duration(milliseconds: 200));

    expect(find.text('LOCALCHECK'), findsOneWidget);
    expect(find.text('Revisar una dirección'), findsOneWidget);

    await tester.drag(find.byType(ListView).first, const Offset(0, -350));
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.text('Asesoría para una patente'), findsOneWidget);
  });

  testWidgets('LOCALCHECK 3D opening splash renders and dismisses cleanly', (WidgetTester tester) async {
    await tester.pumpWidget(const LocalCheckApp(showSplash: true));
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('FACTIBILIDAD · SATÉLITE · 346 COMUNAS'), findsOneWidget);

    await tester.pump(const Duration(milliseconds: 2000));
    await tester.pump();
    expect(find.text('Revisar una dirección'), findsOneWidget);
  });
}
