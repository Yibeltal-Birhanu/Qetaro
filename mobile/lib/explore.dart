part of 'main.dart';

const categories = {
  'BARBERSHOP': (
    'Barbers',
    Icons.content_cut_rounded,
    Color(0xffe4effc),
    Color(0xff285e98),
  ),
  'SALON': (
    'Salons',
    Icons.auto_awesome_outlined,
    Color(0xffffe8dc),
    Color(0xffa3452c),
  ),
  'SPA': ('Spas', Icons.spa_outlined, mint, teal),
  'CLINIC': (
    'Clinics',
    Icons.medical_services_outlined,
    Color(0xffeee9fb),
    Color(0xff62499c),
  ),
};

class Explore extends StatefulWidget {
  final CustomerApi api;
  final VoidCallback booked;
  const Explore(this.api, this.booked, {super.key});
  @override
  State<Explore> createState() => _ExploreState();
}

class _ExploreState extends State<Explore> {
  final search = TextEditingController();
  Timer? debounce;
  String filter = '';
  late Future<Data> items = fetch();
  Future<Data> fetch() => widget.api.call(
    'customer/businesses',
    query: {
      if (filter.isNotEmpty) 'category': filter,
      if (search.text.trim().isNotEmpty) 'q': search.text.trim(),
    },
  );
  Future<void> reload() async {
    debounce?.cancel();
    setState(() {
      items = fetch();
    });
    try {
      await items;
    } on Failure {
      /* rendered inline */
    }
  }

  @override
  void dispose() {
    debounce?.cancel();
    search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RefreshIndicator(
    onRefresh: reload,
    child: ListView(
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      physics: const AlwaysScrollableScrollPhysics(),
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
          child: Row(
            children: [
              Container(
                decoration: BoxDecoration(
                  color: pine,
                  borderRadius: BorderRadius.circular(11),
                ),
                padding: const EdgeInsets.all(4),
                child: CustomPaint(
                  size: const Size.square(30),
                  painter: Mark(1),
                ),
              ),
              const SizedBox(width: 9),
              const Text(
                'Qetaro',
                style: TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w900,
                  letterSpacing: -1,
                ),
              ),
              const Spacer(),
              const Icon(Icons.place_outlined, color: teal, size: 18),
              const Text(
                ' Hawassa',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(24),
            child: ColoredBox(
              color: pine,
              child: CustomPaint(
                painter: Lake(),
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Book your\nnext visit',
                        style: TextStyle(
                          fontSize: 32,
                          fontWeight: FontWeight.w800,
                          color: Colors.white,
                          height: 1.05,
                          letterSpacing: -1.2,
                        ),
                      ),
                      const SizedBox(height: 24),
                      TextField(
                        controller: search,
                        style: const TextStyle(fontSize: 15),
                        textInputAction: TextInputAction.search,
                        onSubmitted: (_) => reload(),
                        onChanged: (_) {
                          debounce?.cancel();
                          debounce = Timer(
                            const Duration(milliseconds: 300),
                            reload,
                          );
                          setState(() {});
                        },
                        decoration: InputDecoration(
                          hintText: 'Service, business or area',
                          prefixIcon: const Icon(Icons.search, color: teal),
                          suffixIcon: search.text.isEmpty
                              ? null
                              : IconButton(
                                  tooltip: 'Clear search',
                                  icon: const Icon(Icons.close),
                                  onPressed: () {
                                    search.clear();
                                    reload();
                                  },
                                ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 14),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 18),
          child: Row(
            children: [
              for (final k in ['', ...categories.keys])
                Padding(
                  padding: const EdgeInsets.only(right: 7),
                  child: ChoiceChip(
                    labelPadding: const EdgeInsets.symmetric(horizontal: 6),
                    label: choiceLabel(filter == k, categories[k]?.$1 ?? 'All'),
                    selected: filter == k,
                    onSelected: (on) {
                      filter = on ? k : '';
                      reload();
                    },
                  ),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 12),
          child: Text(
            search.text.trim().isEmpty
                ? 'Verified businesses'
                : 'Search results',
            style: heading,
          ),
        ),
        result(items, reload, (data) {
          final list = rows(data['businesses']);
          if (list.isEmpty) {
            return feedbackBox(
              'No matches. Try a different service, area or category.',
              icon: Icons.search_off,
            );
          }
          return Column(
            children: [
              for (final b in list) business(b),
              if (list.length == 50)
                const Padding(
                  padding: gutter,
                  child: Text(
                    'Showing 50 results. Search by name or area to narrow the list.',
                    style: small,
                  ),
                ),
            ],
          );
        }),
      ],
    ),
  );
  Widget business(Data b) {
    final category = categories[b['category']]!;
    return Padding(
      padding: const EdgeInsets.fromLTRB(18, 0, 18, 12),
      child: panel(
        Row(
          children: [
            Container(
              width: 52,
              height: 58,
              decoration: BoxDecoration(
                color: category.$3,
                borderRadius: BorderRadius.circular(15),
              ),
              child: Icon(category.$2, color: category.$4, size: 26),
            ),
            const SizedBox(width: 13),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(b['name'], style: title),
                  Text(
                    b['area'] ?? b['address'],
                    style: small,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 5),
                  Text(
                    "${b['serviceCount']} ${b['serviceCount'] == 1 ? 'service' : 'services'}${b['fromPrice'] == null ? '' : '  \u00b7  ${b['fromPrice']}'}",
                    style: const TextStyle(
                      color: teal,
                      fontWeight: FontWeight.w600,
                      fontSize: 13,
                    ),
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: muted),
          ],
        ),
        tap: () async {
          FocusScope.of(context).unfocus();
          final ok = await open<bool>(context, Profile(widget.api, b));
          if (mounted && ok == true) widget.booked();
        },
      ),
    );
  }
}

class Lake extends CustomPainter {
  @override
  void paint(Canvas c, Size size) {
    c.save();
    c.translate(size.width - 170, 0);
    final p = Paint();
    c.drawCircle(const Offset(103, 57), 34, p..color = gold);
    c.drawPath(
      Path()
        ..moveTo(-30, 115)
        ..quadraticBezierTo(42, 30, 95, 77)
        ..quadraticBezierTo(126, 85, 170, 29)
        ..lineTo(170, 150)
        ..lineTo(-30, 150)
        ..close(),
      p..color = const Color(0xff22685b),
    );
    c.drawPath(
      Path()
        ..moveTo(-15, 115)
        ..quadraticBezierTo(50, 100, 93, 85)
        ..quadraticBezierTo(152, 58, 170, 72)
        ..lineTo(170, 150)
        ..lineTo(-15, 150)
        ..close(),
      p..color = const Color(0xff399988),
    );
    c.drawRect(
      const Rect.fromLTWH(0, 97, 170, 58),
      p..color = const Color(0xff20796f),
    );
    for (int i = 0; i < 5; i++) {
      c.drawLine(
        Offset(83 + i * 3, 100 + i * 4),
        Offset(122 - i * 4, 100 + i * 4),
        p
          ..color = gold
          ..strokeWidth = 1.8
          ..strokeCap = StrokeCap.round,
      );
    }
    c.drawPath(
      Path()
        ..moveTo(-60, 120)
        ..quadraticBezierTo(4, 67, 73, 108)
        ..lineTo(80, 150)
        ..lineTo(-60, 150)
        ..close(),
      p..color = pine,
    );
    for (final a in [const Offset(36, 29), const Offset(51, 20)]) {
      c.drawPath(
        Path()
          ..moveTo(a.dx, a.dy)
          ..relativeQuadraticBezierTo(5, 0, 8, 4)
          ..relativeQuadraticBezierTo(2, -4, 7, -5),
        p
          ..style = PaintingStyle.stroke
          ..color = Colors.white,
      );
    }
    c.restore();
  }

  @override
  bool shouldRepaint(Lake old) => false;
}

String cost(Data s) =>
    s['price'] == null ? 'Ask for price' : "${s['price']} ${s['currency']}";

class Profile extends StatefulWidget {
  final CustomerApi api;
  final Data business;
  const Profile(this.api, this.business, {super.key});
  @override
  State<Profile> createState() => _ProfileState();
}

class _ProfileState extends State<Profile> {
  int index = 0;
  late Future<Data> profile = fetch();
  Future<Data> fetch() => widget.api.call(
    "customer/businesses/${Uri.encodeComponent(widget.business['slug'])}",
  );
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Choose a service')),
    body: SafeArea(
      child: result(
        profile,
        () => setState(() {
          profile = fetch();
        }),
        (b) {
          final branches = rows(b['branches']);
          if (branches.isEmpty) return feedbackBox('No branches available.');
          final branch = branches[index];
          return ListView(
            padding: gutter,
            children: [
              const Row(
                children: [
                  Icon(Icons.verified, size: 17, color: teal),
                  Text('  Verified business', style: small),
                ],
              ),
              Text(b['name'], style: heading.copyWith(fontSize: 29)),
              if (b['description'] != null)
                Text(b['description'], style: small),
              gap,
              if (branches.length > 1)
                DropdownButtonFormField<int>(
                  initialValue: index,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Branch'),
                  items: [
                    for (final (i, item) in branches.indexed)
                      DropdownMenuItem(value: i, child: Text(item['name'])),
                  ],
                  onChanged: (v) => setState(() => index = v!),
                ),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.place_outlined),
                title: Text(branch['name']),
                subtitle: Text("${branch['address']}\n${b['phone']}"),
              ),
              gap,
              const Text('Services', style: heading),
              gap,
              if (rows(branch['services']).isEmpty)
                feedbackBox('No services listed yet.'),
              for (final s in rows(branch['services'])) service(b, branch, s),
            ],
          );
        },
      ),
    ),
  );
  Widget service(Data b, Data branch, Data s) {
    final payment = quote(s);
    final providers = rows(
      branch['providers'],
    ).where((p) => s['providerIds'].contains(p['id'])).toList();
    if (payment == null) providers.clear();
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: panel(
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(s['name'], style: title),
                  if (s['description'] != null)
                    Text(s['description'], style: small),
                  Text(
                    providers.isEmpty
                        ? payment == null
                              ? 'Call the branch for a price'
                              : 'Currently unavailable'
                        : "${s['durationMinutes']} min   ·   ${cost(s)}",
                    style: small.copyWith(color: teal),
                  ),
                  if (payment != null &&
                      payment.due != "0.00" &&
                      providers.isNotEmpty)
                    Text(
                      b["demoPayments"] == true
                          ? "Test deposit (no charge)"
                          : "ETB ${payment.due} to book (50%)",
                      style: small,
                    ),
                ],
              ),
            ),
            if (providers.isNotEmpty)
              const Icon(Icons.arrow_forward, color: teal),
          ],
        ),
        tap: providers.isEmpty
            ? null
            : () async {
                final ok = await open<bool>(
                  context,
                  Booking(widget.api, b, branch, s, providers),
                );
                if (mounted && ok == true) Navigator.pop(context, true);
              },
      ),
    );
  }
}
