import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'api.dart';

part 'explore.dart';
part 'booking.dart';
part 'payment.dart';
part 'account.dart';

const pine = Color(0xff093d38),
    teal = Color(0xff087767),
    mint = Color(0xffdff3ec),
    muted = Color(0xff536b68),
    paper = Color(0xfff7f9f7),
    line = Color(0xffdfe8e4),
    gold = Color(0xffffb858);
const gutter = EdgeInsets.all(20);
const gap = SizedBox(height: 16);
const heading = TextStyle(
  fontFamily: 'Roboto',
  fontSize: 21,
  fontWeight: FontWeight.w800,
  letterSpacing: -.65,
  color: pine,
);
const small = TextStyle(fontSize: 14, color: muted, height: 1.5);
const title = TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: pine);
void main() => runApp(Qetaro(api: CustomerApi()));

class Qetaro extends StatelessWidget {
  final CustomerApi api;
  const Qetaro({super.key, required this.api});
  @override
  Widget build(BuildContext context) {
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(15),
    );
    final border = OutlineInputBorder(
      borderRadius: BorderRadius.circular(15),
      borderSide: const BorderSide(color: line),
    );
    return MaterialApp(
      title: 'Qetaro',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        fontFamily: 'Roboto',
        colorScheme: ColorScheme.fromSeed(
          seedColor: teal,
          primary: teal,
          onSurface: pine,
          surface: Colors.white,
        ),
        scaffoldBackgroundColor: paper,
        dividerColor: line,
        appBarTheme: const AppBarTheme(
          backgroundColor: paper,
          foregroundColor: pine,
          centerTitle: false,
          titleTextStyle: heading,
          scrolledUnderElevation: 0,
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: Colors.white,
          border: border,
          enabledBorder: border,
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            minimumSize: const Size(110, 54),
            shape: shape,
            textStyle: const TextStyle(
              fontFamily: 'Roboto',
              fontWeight: FontWeight.bold,
              fontSize: 16,
            ),
          ),
        ),
        chipTheme: const ChipThemeData(
          showCheckmark: false,
          padding: EdgeInsets.symmetric(horizontal: 5, vertical: 6),
          side: BorderSide(color: line),
          selectedColor: pine,
          backgroundColor: Colors.white,
          shape: StadiumBorder(),
        ),
        navigationBarTheme: const NavigationBarThemeData(
          backgroundColor: Colors.white,
          indicatorColor: mint,
          height: 72,
        ),
      ),
      home: Home(api: api),
    );
  }
}

Widget choiceLabel(bool selected, String text) => Text(
  text,
  style: TextStyle(
    fontFamily: 'Roboto',
    color: selected ? Colors.white : pine,
    fontWeight: FontWeight.w600,
    fontSize: 14,
  ),
);
Widget panel(Widget child, {VoidCallback? tap, Color color = Colors.white}) =>
    Material(
      color: color,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: const BorderSide(color: line),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: tap,
        child: Padding(padding: const EdgeInsets.all(16), child: child),
      ),
    );

Widget feedbackBox(
  String message, {
  VoidCallback? retry,
  IconData icon = Icons.info_outline,
}) => Padding(
  padding: gutter,
  child: Column(
    children: [
      Icon(icon, size: 38, color: teal),
      gap,
      Text(message, style: small, textAlign: TextAlign.center),
      if (retry != null)
        TextButton.icon(
          onPressed: retry,
          icon: const Icon(Icons.refresh),
          label: const Text('Try again'),
        ),
    ],
  ),
);
Widget loading() => const Center(
  child: Padding(padding: gutter, child: CircularProgressIndicator()),
);
Widget result(
  Future<Data> future,
  VoidCallback retry,
  Widget Function(Data) render,
) => FutureBuilder<Data>(
  future: future,
  builder: (context, snap) {
    if (snap.connectionState != ConnectionState.done) return loading();
    if (snap.hasError) return feedbackBox(snap.error.toString(), retry: retry);
    return render(snap.requireData);
  },
);
void notice(BuildContext context, Object message) =>
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message.toString())));
Future<T?> open<T>(BuildContext context, Widget page) =>
    Navigator.of(context).push<T>(MaterialPageRoute(builder: (_) => page));

class Home extends StatefulWidget {
  final CustomerApi api;
  const Home({super.key, required this.api});
  @override
  State<Home> createState() => _HomeState();
}

class _HomeState extends State<Home> {
  int tab = 0;
  bool splash = true;
  late final restore = widget.api.restore();
  @override
  void initState() {
    super.initState();
    unawaited(restore);
  }

  void select(int i) => setState(() => tab = i);
  @override
  Widget build(BuildContext context) {
    final api = widget.api;
    return Stack(
      children: [
        Scaffold(
          body: SafeArea(
            bottom: false,
            child: IndexedStack(
              index: tab,
              children: [
                Explore(api, () => select(1)),
                if (tab == 1)
                  Personal(api, true, restore, () => select(0))
                else
                  const SizedBox.shrink(),
                if (tab == 2)
                  Personal(api, false, restore, () => select(1))
                else
                  const SizedBox.shrink(),
              ],
            ),
          ),
          bottomNavigationBar: NavigationBar(
            selectedIndex: tab,
            onDestinationSelected: select,
            destinations: const [
              NavigationDestination(
                icon: Icon(Icons.explore_outlined),
                selectedIcon: Icon(Icons.explore),
                label: 'Explore',
              ),
              NavigationDestination(
                icon: Icon(Icons.calendar_today_outlined),
                selectedIcon: Icon(Icons.calendar_month),
                label: 'Appointments',
              ),
              NavigationDestination(
                icon: Icon(Icons.person_outline),
                selectedIcon: Icon(Icons.person),
                label: 'Account',
              ),
            ],
          ),
        ),
        if (splash) Splash(() => setState(() => splash = false)),
      ],
    );
  }
}

class Splash extends StatelessWidget {
  final VoidCallback done;
  const Splash(this.done, {super.key});
  @override
  Widget build(BuildContext context) => Positioned.fill(
    child: BlockSemantics(
      child: Material(
        color: pine,
        child: TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: 1),
          duration: Duration(
            milliseconds: MediaQuery.disableAnimationsOf(context) ? 1 : 1550,
          ),
          onEnd: done,
          builder: (context, t, child) {
            final reveal = Curves.easeOut.transform(
              ((t - .3) * 2.2).clamp(0, 1),
            );
            return Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  CustomPaint(size: const Size.square(100), painter: Mark(t)),
                  gap,
                  Opacity(
                    opacity: reveal,
                    child: Transform.translate(
                      offset: Offset(0, 15 * (1 - reveal)),
                      child: child,
                    ),
                  ),
                ],
              ),
            );
          },
          child: const Text(
            'Qetaro',
            style: TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w800,
              letterSpacing: -2,
              fontSize: 42,
            ),
          ),
        ),
      ),
    ),
  );
}

class Mark extends CustomPainter {
  final double t;
  Mark(this.t);
  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 100);
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 12
      ..strokeCap = StrokeCap.round
      ..color = Colors.white;
    canvas.drawArc(
      const Rect.fromLTWH(14, 12, 68, 68),
      .72,
      math.pi * 2 * Curves.easeOut.transform((t * 1.8).clamp(0, 1)),
      false,
      pen,
    );
    final turn = Curves.easeInOutCubic.transform((t / .91).clamp(0, 1));
    canvas.translate(48, 46);
    canvas.rotate((turn - 1) * math.pi / 3);
    canvas.drawLine(Offset.zero, const Offset(0, -17), pen..strokeWidth = 7);
    canvas.rotate((turn - 1) * math.pi * 5 / 3);
    final tail = Curves.easeOut.transform(((t - .80) * 5).clamp(0, 1));
    canvas.drawLine(
      Offset.zero,
      Offset(17 + 17 * tail, 17 + 18 * tail),
      pen
        ..color = gold
        ..strokeWidth = 9 + 2 * tail,
    );
  }

  @override
  bool shouldRepaint(Mark old) => old.t != t;
}
