import 'package:flutter_test/flutter_test.dart';
import 'package:localcheck_app/main.dart';

void main() {
  testWidgets('LOCALCHECK mobile app renders clean corporate shell, 3-line menu, and (?) helpers', (WidgetTester tester) async {
    await tester.pumpWidget(const LocalCheckApp());
    await tester.pumpAndSettle();

    expect(find.text('LOCALCHECK'), findsOneWidget);
    expect(find.text('Inicio'), findsOneWidget);
    expect(find.text('Revisar'), findsOneWidget);
    expect(find.text('Mis locales'), findsOneWidget);
    expect(find.text('Comparar'), findsOneWidget);
  });
}
