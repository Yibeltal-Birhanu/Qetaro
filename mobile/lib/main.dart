import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';
import 'api.dart';

part 'explore.dart';
part 'booking.dart';
part 'payment.dart';
part 'account.dart';
part 'favorites.dart';
part 'brand.dart';
part 'visits.dart';

const ink = Color(0xff082f2d),
    accent = Color(0xff007865),
    blush = Color(0xffe0f6ee),
    muted = Color(0xff576b68),
    paper = Colors.white,
    line = Color(0xffe3eeeb),
    fog = Color(0xfff4faf8),
    highlight = Color(0xff009680);
const gutter = EdgeInsets.all(20);
const gap = SizedBox(height: 16);
const heading = TextStyle(
  fontFamily: 'Roboto',
  fontSize: 21,
  fontWeight: FontWeight.w800,
  letterSpacing: -.65,
  color: ink,
);
const small = TextStyle(fontSize: 13, color: muted, height: 1.45);
const title = TextStyle(
  fontFamily: 'Roboto',
  fontSize: 17,
  fontWeight: FontWeight.w700,
  color: ink,
);
void main() => runApp(TeraHub(api: CustomerApi()));

class TeraHub extends StatelessWidget {
  final CustomerApi api;
  const TeraHub({super.key, required this.api});
  @override
  Widget build(BuildContext context) {
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(13),
    );
    final border = OutlineInputBorder(
      borderRadius: BorderRadius.circular(15),
      borderSide: const BorderSide(color: line),
    );
    return MaterialApp(
      title: 'TeraHub',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        fontFamily: 'Roboto',
        colorScheme: ColorScheme.fromSeed(
          seedColor: accent,
          primary: accent,
          onSurface: ink,
          surface: Colors.white,
        ),
        scaffoldBackgroundColor: paper,
        dividerColor: line,
        appBarTheme: const AppBarTheme(
          backgroundColor: paper,
          foregroundColor: ink,
          centerTitle: true,
          titleTextStyle: title,
          scrolledUnderElevation: 0,
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: fog,
          border: border,
          enabledBorder: border,
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            backgroundColor: accent,
            foregroundColor: Colors.white,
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
          selectedColor: ink,
          backgroundColor: fog,
          shape: StadiumBorder(),
        ),
        snackBarTheme: const SnackBarThemeData(
          behavior: SnackBarBehavior.floating,
          backgroundColor: ink,
        ),
        bottomSheetTheme: const BottomSheetThemeData(
          backgroundColor: paper,
          surfaceTintColor: Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
          ),
        ),
        dialogTheme: const DialogThemeData(
          backgroundColor: paper,
          surfaceTintColor: Colors.transparent,
        ),
        iconButtonTheme: IconButtonThemeData(
          style: IconButton.styleFrom(
            foregroundColor: ink,
            backgroundColor: fog,
          ),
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
    color: selected ? Colors.white : ink,
    fontWeight: FontWeight.w600,
    fontSize: 14,
  ),
);
Widget panel(Widget child, {VoidCallback? tap, Color color = Colors.white}) =>
    DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        boxShadow: const [
          BoxShadow(
            color: Color(0x0e181821),
            offset: Offset(0, 6),
            blurRadius: 20,
          ),
        ],
      ),
      child: Material(
        color: color,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: line),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: tap,
          child: Padding(padding: const EdgeInsets.all(16), child: child),
        ),
      ),
    );

Widget avatar(String name, {double radius = 23}) => CircleAvatar(
  radius: radius,
  backgroundColor: fog,
  child: Text(
    name
        .trim()
        .split(RegExp(r'\s+'))
        .where((x) => x.isNotEmpty)
        .take(2)
        .map((x) => x.characters.first.toUpperCase())
        .join(),
    style: title.copyWith(fontSize: radius * .65),
  ),
);

Widget dock(int tab, ValueChanged<int> select) {
  const tabs = [
    ('Explore', Icons.explore_outlined, Icons.explore_rounded),
    (
      'Appointments',
      Icons.calendar_today_outlined,
      Icons.calendar_month_rounded,
    ),
    ('Favorites', Icons.favorite_border, Icons.favorite),
    ('Account', Icons.person_outline_rounded, Icons.person_rounded),
  ];
  return SafeArea(
    top: false,
    minimum: const EdgeInsets.fromLTRB(14, 4, 14, 10),
    child: Container(
      decoration: BoxDecoration(
        color: paper,
        borderRadius: BorderRadius.circular(26),
        border: Border.all(color: line),
        boxShadow: const [
          BoxShadow(
            color: Color(0x15181822),
            offset: Offset(0, 4),
            blurRadius: 22,
          ),
        ],
      ),
      child: Material(
        color: Colors.transparent,
        child: Row(
          children: [
            for (final (i, item) in tabs.indexed)
              Expanded(
                flex: i == 1 ? 16 : 10,
                child: Semantics(
                  selected: i == tab,
                  button: true,
                  child: InkWell(
                    onTap: () => select(i),
                    borderRadius: BorderRadius.circular(26),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Badge(
                            isLabelVisible: i == tab,
                            backgroundColor: highlight,
                            child: Icon(
                              i == tab ? item.$3 : item.$2,
                              size: 24,
                              color: i == tab ? ink : muted,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            item.$1,
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: i == tab
                                  ? FontWeight.w800
                                  : FontWeight.w500,
                              color: i == tab ? ink : muted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    ),
  );
}

Widget feedbackBox(
  String message, {
  VoidCallback? retry,
  IconData icon = Icons.info_outline,
}) => Padding(
  padding: gutter,
  child: Column(
    children: [
      Icon(icon, size: 38, color: accent),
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
    widget.api.user.addListener(onAccount);
    unawaited(
      restore.then((_) {
        if (mounted) onAccount();
      }),
    );
  }

  void onAccount() {
    widget.api.saved.value = [];
    if (mounted) setState(() {});
    if (!widget.api.visits) unawaited(widget.api.refreshFavorites());
  }

  @override
  void dispose() {
    widget.api.user.removeListener(onAccount);
    super.dispose();
  }

  void select(int i) => setState(() => tab = i);
  @override
  Widget build(BuildContext context) {
    final api = widget.api;
    return Stack(
      children: [
        if (api.visits)
          VisitDesk(api)
        else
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
                    Favorites(api, () => select(1))
                  else
                    const SizedBox.shrink(),
                  if (tab == 3)
                    Personal(api, false, restore, () => select(1))
                  else
                    const SizedBox.shrink(),
                ],
              ),
            ),
            bottomNavigationBar: dock(tab, select),
          ),
        if (splash) Splash(() => setState(() => splash = false)),
      ],
    );
  }
}
