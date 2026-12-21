import 'package:flutter_test/flutter_test.dart';
import 'package:localcheck_app/main.dart';

void main() {
  testWidgets('LOCALCHECK mobile app renders navigation and brand header', (WidgetTester tester) async {
    await tester.pumpWidget(const LocalCheckApp());
    expect(find.text('LOCALCHECK'), findsOneWidget);
    expect(find.text('Evaluar'), findsOneWidget);
    expect(find.text('Pasaportes'), findsOneWidget);
    expect(find.text('Comparar 10'), findsOneWidget);
    expect(find.text('Mi Perfil'), findsOneWidget);
  });
}
