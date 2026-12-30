import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:localcheck_app/main.dart';

void main() {
  testWidgets('LOCALCHECK 2-choice native portal renders cleanly', (WidgetTester tester) async {
    await tester.pumpWidget(const LocalCheckApp());
    await tester.pump(const Duration(milliseconds: 200));

    expect(find.text('LOCALCHECK'), findsOneWidget);
    expect(find.text('Revisar una dirección'), findsOneWidget);

    await tester.drag(find.byType(ListView).first, const Offset(0, -350));
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.text('Asesoría para una patente'), findsOneWidget);
  });
}
