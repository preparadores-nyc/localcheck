import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:localcheck_app/main.dart';

void main() {
  testWidgets('LOCALCHECK White & Graphite workspace renders cleanly with zero fake records', (WidgetTester tester) async {
    await tester.pumpWidget(const LocalCheckApp());
    await tester.pump(const Duration(milliseconds: 400));

    expect(find.text('LOCAL'), findsOneWidget);
    expect(find.text('CHECK'), findsOneWidget);
    expect(find.text('RESUMEN'), findsOneWidget);
    expect(find.text('Nueva evaluación'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.text('Aún no has realizado evaluaciones.'),
      200.0,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Aún no has realizado evaluaciones.'), findsOneWidget);
  });
}
