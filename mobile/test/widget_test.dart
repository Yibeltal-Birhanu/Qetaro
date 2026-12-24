import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:qetaro_customer/api.dart';
import 'package:qetaro_customer/main.dart';

class TestApi extends CustomerApi {
  String visitStatus = 'CONFIRMED';
  bool paused = false;
  bool booked = false;
  final favorites = <Data>[];
  bool demo = false;
  bool home = false;
  @override
  Future<bool> openCheckout(String url) async => true;
  Data get deposit => {
    'id': 'txn',
    'status': 'PENDING',
    'startsAt': when,
    'amount': '125.00',
    'balance': '125.00',
    'checkoutUrl': 'https://checkout.chapa.co/test',
    'expiresAt': DateTime.now()
        .add(const Duration(minutes: 10))
        .toIso8601String(),
  };
  final business = {
    'id': 'biz',
    'name': 'Lake Studio',
    'slug': 'lake',
    'category': 'SALON',
    'area': 'Center',
    'serviceCount': 1,
    'fromPrice': 'from ETB 250',
  };
  final service = {
    'id': 'hair',
    'name': 'Haircut',
    'durationMinutes': 30,
    'price': '250',
    'currency': 'ETB',
    'providerIds': ['sam'],
  };
  final provider = {'id': 'sam', 'displayName': 'Sam'};
  Data get branch => {
    'id': 'one',
    'area': 'Center',
    'address': 'Lake Road',
    'name': 'Main',
    'services': [service],
    'providers': [provider],
  };
  String when = '2027-01-03T09:00:00Z';
  @override
  Future<void> restore() async {}
  @override
  Future<Data> call(
    String path, {
    Data? body,
    Map<String, String>? query,
  }) async {
    switch (path) {
      case 'visits/login':
        user.value = {
          'home': '/visits',
          'fullName': 'Mimi',
          'phone': '0912345678',
        };
        return {};
      case 'visits':
        if (body != null) {
          paused = body['paused'];
          return {};
        }
        return {
          'name': 'Mimi Home Studio',
          'day': {
            'date': query?['date'] ?? '2027-01-03',
            'today': '2027-01-03',
            'buffer': 30,
            'paused': paused,
            'services': [
              {'name': 'Haircut', 'durationMinutes': 30, 'price': '250'},
            ],
            'visits': query?['date'] == null
                ? [
                    {
                      'id': 'home',
                      'reference': 'QT-27-000001',
                      'service': 'Haircut',
                      'name': 'Test customer',
                      'phone': '0912345678',
                      'address': 'Hawassa, Lake Road',
                      'status': visitStatus,
                      'startsAt': '2027-01-03T09:00:00Z',
                    },
                  ]
                : [],
          },
        };
      case 'business/appointments/home/transition':
        visitStatus = body!['to'];
        return {};
      case 'customer/favorites':
        if (body != null) {
          favorites.removeWhere((item) => item['id'] == body['id']);
          if (body['saved']) {
            favorites.add({
              ...body,
              'business': business,
              'name': switch (body['kind']) {
                'provider' => 'Sam',
                'service' => 'Haircut',
                _ => 'Lake Studio',
              },
            });
          }
        }
        return {
          'favorites': [...favorites],
        };
      case 'customer/businesses':
        return {
          'businesses':
              query?['category'] == 'CLINIC' ||
                  query?['homeVisits'] != home.toString()
              ? []
              : [business],
        };
      case 'customer/businesses/lake':
        return {
          ...business,
          'demoPayments': demo,
          'homeVisits': home,
          'branches': [branch],
          'phone': '0912345678',
        };
      case 'providers/alex/availability':
      case 'providers/robin/availability':
      case 'providers/sam/availability':
        expect(query?['serviceId'], path.contains('/sam/') ? 'hair' : 'long');
        return {
          'slots': [
            {'startsAt': '2027-01-03T09:00:00Z'},
            {'startsAt': '2027-01-03T10:00:00Z'},
          ],
        };
      case 'auth/logout':
        return {};
      case 'auth/register':
        expect(body?['email'], 'customer@example.com');
        user.value = {'fullName': body!['fullName'], 'phone': body['phone']};
        return {};
      case 'customer/login':
        expect(body?['email'], 'customer@example.com');
        expect(body?.containsKey('phone'), isFalse);
        user.value = {'fullName': 'Customer', 'phone': '0912345678'};
        return {};
      case 'appointments':
        expect(body!['idempotencyKey'], isNotEmpty);
        expect(body['startsAt'], when);
        expect(body['providerId'], 'sam');
        expect(body['expectedTotal'], '250');
        if (home) expect(body['visitAddress'], 'Main road gate 22');
        if (demo) {
          expect(body['demoPayment'], isTrue);
          booked = true;
          return {'reference': 'QA123', 'demoPayment': true};
        }
        return {'deposit': deposit};
      case 'customer/deposits':
        expect(body!['id'], 'txn');
        booked = true;
        return {...deposit, 'status': 'PAID', 'reference': 'QA123'};
      case 'customer/appointments':
        return {
          'upcoming': [
            if (booked)
              {
                'id': 'apt',
                'reference': 'QA123',
                'service': service,
                'provider': provider,
                'branch': branch,
                'business': business,
                'startsAt': when,
                'canCancel': true,
                'canReschedule': true,
                'status': 'CONFIRMED',
              },
          ],
          'past': [],
        };
      case 'appointments/apt/reschedule':
        when = body!['startsAt'];
        return {'reference': 'QA456'};
      case 'appointments/apt/cancel':
        booked = false;
        return {};
      default:
        throw StateError(path);
    }
  }
}

void main() {
  testWidgets('TeraHub splash completes after the clock and wordmark reveal', (
    tester,
  ) async {
    await tester.pumpWidget(TeraHub(api: TestApi()));
    await tester.pump(const Duration(milliseconds: 1800));
    expect(find.byType(Splash), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 601));
    await tester.pump();
    expect(find.byType(Splash), findsNothing);
    expect(find.byType(TeraHubLogo), findsOneWidget);
    await tester.pumpAndSettle();
  });

  testWidgets('Reduced motion skips the launch delay', (tester) async {
    tester.binding.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(
      tester.binding.platformDispatcher.clearAccessibilityFeaturesTestValue,
    );
    await tester.pumpWidget(TeraHub(api: TestApi()));
    await tester.pump(const Duration(milliseconds: 16));
    await tester.pump();
    expect(find.byType(Splash), findsNothing);
    await tester.pumpAndSettle();
  });

  test('Odd santim rounds up the deposit without overcharging', () {
    expect(quote({'price': '101.01', 'currency': 'ETB'}), (
      due: '50.51',
      balance: '50.50',
    ));
    expect(quote({'price': null, 'currency': 'ETB'}), isNull);
  });
  testWidgets('New customer registration from Account', (tester) async {
    final api = TestApi();
    await tester.pumpWidget(TeraHub(api: api));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Account'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sign in or register'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('New to TeraHub? Create account'));
    await tester.pumpAndSettle();
    final fields = find.byType(TextField);
    await tester.enterText(fields.at(0), 'Test Customer');
    await tester.enterText(fields.at(1), '0912345678');
    await tester.enterText(fields.at(2), 'customer@example.com');
    await tester.enterText(fields.at(3), 'example123');
    await tester.ensureVisible(find.text('Create account'));
    await tester.tap(find.text('Create account'));
    await tester.pumpAndSettle();
    expect(find.text('Test Customer'), findsOneWidget);
    expect(find.text('Sign out'), findsOneWidget);
    expect(find.byType(SignIn), findsNothing);
    FlutterSecureStorage.setMockInitialValues({});
    await tester.ensureVisible(find.text('Sign out'));
    await tester.tap(find.text('Sign out'));
    await tester.pumpAndSettle();
    expect(api.user.value, isNull);
    expect(find.text('Test Customer'), findsNothing);
    await tester.tap(find.text('Sign in or register'));
    await tester.pumpAndSettle();
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(find.byType(SignIn), findsNothing);
    expect(find.text('Sign in or register'), findsOneWidget);
    expect(find.text('Test Customer'), findsNothing);
  });
  testWidgets(
    'Independent owner signs in, handles a visit, pauses and signs out',
    (tester) async {
      FlutterSecureStorage.setMockInitialValues({});
      final api = TestApi();
      await tester.pumpWidget(TeraHub(api: api));
      await tester.pumpAndSettle();
      Future<void> tap(String label) async {
        final target = find.text(label).last;
        await tester.ensureVisible(target);
        await tester.pumpAndSettle();
        await tester.tap(target);
        await tester.pumpAndSettle();
      }

      await tap('Account');
      await tap('Home visit provider sign in');
      await tester.enterText(find.byType(TextField).first, '0912345678');
      await tester.enterText(find.byType(TextField).last, 'testpass1');
      await tap('Sign in');
      expect(find.text('Explore'), findsNothing);
      expect(find.text('Hawassa, Lake Road'), findsOneWidget);
      await tap('I’ve arrived');
      await tap('Confirm');
      expect(api.visitStatus, 'ARRIVED');
      await tester.tap(find.byTooltip('Next day'));
      await tester.pumpAndSettle();
      expect(find.text('No visits scheduled for this day.'), findsOneWidget);
      await tap('My work');
      await tap('Accept new bookings');
      await tap('Save availability');
      expect(api.paused, isTrue);
      await tester.tap(find.byTooltip('Sign out'));
      await tester.pumpAndSettle();
      expect(find.text('Explore'), findsOneWidget);
      expect(find.text('My work'), findsNothing);
    },
  );

  test('EAT rolls over at 21:00 UTC', () {
    expect(visitTime('2027-01-01T21:15:00Z'), contains('2 Jan 2027'));
  });
  for (final (category, role) in [
    ('CLINIC', 'Practitioner'),
    ('SPA', 'Therapist'),
    ('BARBERSHOP', 'Barber'),
    ('SALON', 'Stylist'),
  ]) {
    testWidgets('Changes service and provider for $category', (tester) async {
      tester.view.physicalSize = const Size(360, 780);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final api = TestApi();
      final second = {
        ...api.service,
        'name': 'Extended visit',
        'id': 'long',
        'providerIds': ['alex', 'robin'],
      };
      final team = [
        api.provider,
        {'id': 'alex', 'displayName': 'Alex'},
        {'id': 'robin', 'displayName': 'Robin'},
      ];
      await tester.pumpWidget(
        MaterialApp(
          home: Booking(
            api,
            {...api.business, 'category': category},
            {
              ...api.branch,
              'services': [api.service, second],
              'providers': team,
            },
            api.service,
            [api.provider],
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text(role), findsOneWidget);
      await tester.tap(find.text('12:00 PM'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Change service'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Extended visit'));
      await tester.pumpAndSettle();
      expect(
        tester
            .widget<FilledButton>(find.widgetWithText(FilledButton, 'Continue'))
            .onPressed,
        isNull,
      );
      await tester.tap(find.text('Alex'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Robin'));
      await tester.pumpAndSettle();
      expect(find.text('Robin'), findsOneWidget);
      expect(find.text('Alex'), findsNothing);
      expect(find.text('Sam'), findsNothing);
    });
  }
  testWidgets(
    'Save a place, service and professional, then book a home visit from Favorites',
    (tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final api = TestApi()
        ..demo = true
        ..home = true;
      api.user.value = {'fullName': 'Customer', 'phone': '0912345678'};
      await tester.pumpWidget(TeraHub(api: api));
      await tester.pumpAndSettle();
      Future<void> tap(Finder f) async {
        await tester.ensureVisible(f.last);
        await tester.pumpAndSettle();
        await tester.tap(f.last);
        await tester.pumpAndSettle();
      }

      await tap(find.text('Home visits'));
      await tap(find.byTooltip('Save Lake Studio'));
      await tap(find.text('Lake Studio'));
      await tap(find.byTooltip('Save Haircut'));
      await tap(find.byTooltip('Save Sam'));
      await tester.pageBack();
      await tester.pumpAndSettle();
      await tap(find.text('Favorites'));
      expect(api.favorites, hasLength(3));
      await tap(find.byTooltip('Remove Haircut from favorites'));
      expect(api.favorites, hasLength(2));
      await tap(find.text('Sam'));
      await tap(find.text('Haircut'));
      await tap(find.text('12:00 PM'));
      await tap(find.text('Continue'));
      expect(
        find.text('Enter your area and a nearby landmark.'),
        findsOneWidget,
      );
      await tester.enterText(find.byType(TextField).last, 'Main road gate 22');
      await tap(find.text('Continue'));
      await tap(find.text('Pay & confirm (test)'));
      expect(find.text('Booking confirmed'), findsOneWidget);
    },
  );

  for (final demo in [true, false]) {
    testWidgets('Sign in, book, move and cancel (demo = $demo)', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(360, 780);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final api = TestApi()..demo = demo;
      await tester.pumpWidget(TeraHub(api: api));
      expect(find.byType(Splash), findsOneWidget);
      await tester.pumpAndSettle();
      expect(find.byType(Splash), findsNothing);
      Future<void> tap(String text) async {
        final finder = find.text(text).last;
        await tester.ensureVisible(finder);
        await tester.pumpAndSettle();
        await tester.tap(finder);
        await tester.pumpAndSettle();
      }

      await tap('Home visits');
      expect(find.textContaining('No matches'), findsOneWidget);
      await tap('At a business');
      expect(find.text('Lake Studio'), findsOneWidget);
      await tap('Clinics');
      expect(find.textContaining('No matches'), findsOneWidget);
      await tap('All');
      await tap('Lake Studio');
      await tap('Haircut');
      await tap('12:00 PM');
      await tap('Continue');
      await tester.enterText(
        find.byType(TextField).at(0),
        'customer@example.com',
      );
      await tester.enterText(find.byType(TextField).at(1), 'example123');
      await tap('Sign in');
      if (demo) {
        await tap('Pay & confirm (test)');
        expect(api.booked, isTrue);
      } else {
        expect(find.textContaining('ETB 125.00 due'), findsOneWidget);
        await tap('Pay ETB 125.00 with Chapa');
        expect(api.booked, isFalse);
        await tap('Check payment');
      }
      expect(find.text('Booking confirmed'), findsOneWidget);
      await tap('View appointments');
      await tap('Reschedule');
      await tap('1:00 PM');
      await tap('Review appointment');
      await tap('Confirm new time');
      await tap('View appointments');
      expect(api.when, '2027-01-03T10:00:00Z');
      await tap('Cancel');
      await tap('Keep booking');
      expect(api.booked, isTrue);
      await tap('Cancel');
      await tap('Yes, cancel');
      expect(find.text('No upcoming appointments.'), findsOneWidget);
    });
  }
}
