import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:settle_up/app.dart';

void main() {
  testWidgets('dashboard and primary navigation render', (tester) async {
    await tester.pumpWidget(const SettleUpApp());
    await tester.pumpAndSettle();

    expect(find.text('SettleUp'), findsOneWidget);
    expect(find.text('Good afternoon, Hardik'), findsOneWidget);
    expect(find.text('Your groups'), findsOneWidget);
    expect(find.text('Add expense'), findsWidgets);
  });

  testWidgets('add expense flow opens without errors', (tester) async {
    await tester.pumpWidget(const SettleUpApp());
    await tester.pumpAndSettle();

    await tester.tap(find.text('Add expense').first);
    await tester.pumpAndSettle();

    expect(find.text('GOA TRIP'), findsOneWidget);
    expect(find.text('What was this expense for?'), findsOneWidget);
    expect(
      tester.getTopLeft(find.text('Add expense').last).dy,
      greaterThan(450),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('desktop layout renders without errors', (tester) async {
    tester.view.physicalSize = const Size(1280, 720);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const SettleUpApp());
    await tester.pumpAndSettle();

    expect(find.text('Quick actions'), findsOneWidget);
    expect(find.text('Your groups'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
