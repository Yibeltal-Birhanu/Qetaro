part of 'main.dart';

const categories = {
  'BARBERSHOP': (
    'Barbers',
    Icons.content_cut_rounded,
    'barber',
    'Barber',
    'Grooming',
  ),
  'SALON': (
    'Salons',
    Icons.auto_awesome_outlined,
    'salon',
    'Stylist',
    'Hair & beauty',
  ),
  'SPA': ('Spas', Icons.spa_outlined, 'spa', 'Therapist', 'Treatments'),
  'CLINIC': (
    'Clinics',
    Icons.medical_services_outlined,
    'clinic',
    'Practitioner',
    'Consultations',
  ),
};

Widget cover(CustomerApi api, Data b, {bool detail = false}) {
  final c = categories[b['category']]!;
  return AspectRatio(
    aspectRatio: detail ? 2.15 : 2.65,
    child: Stack(
      fit: StackFit.expand,
      children: [
        if (b['coverId'] != null)
          photo(
            api,
            b['coverId'],
            fallback: Image.asset('assets/${c.$3}.jpg', fit: BoxFit.cover),
          )
        else
          ColorFiltered(
            colorFilter: const ColorFilter.matrix([
              .38,
              .52,
              .10,
              0,
              0,
              .16,
              .74,
              .10,
              0,
              0,
              .16,
              .52,
              .32,
              0,
              0,
              0,
              0,
              0,
              1,
              0,
            ]),
            child: Image.asset(
              'assets/${c.$3}.jpg',
              fit: BoxFit.cover,
              excludeFromSemantics: true,
            ),
          ),
        Positioned(right: 10, top: 8, child: Heart(api, 'business', b)),
        Align(
          alignment: Alignment.bottomLeft,
          child: Container(
            margin: const EdgeInsets.all(12),
            padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 10),
            decoration: BoxDecoration(
              color: paper,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(c.$2, color: ink, size: 15),
                const SizedBox(width: 6),
                Text(
                  c.$5,
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    ),
  );
}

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
  bool homeOnly = false;
  String filter = '';
  late Future<Data> items = fetch();
  Future<Data> fetch() => widget.api.call(
    'customer/businesses',
    query: {
      'homeVisits': homeOnly.toString(),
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
              const Flexible(child: TeraHubLogo()),
              const Spacer(),
              const Icon(Icons.place_outlined, color: accent, size: 18),
              const Text(
                ' Hawassa',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 14),
          child: Row(
            children: [
              for (final visit in [false, true])
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 3),
                    child: Semantics(
                      selected: homeOnly == visit,
                      button: true,
                      child: Material(
                        color: homeOnly == visit ? ink : fog,
                        borderRadius: BorderRadius.circular(16),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(16),
                          onTap: () {
                            FocusScope.of(context).unfocus();
                            if (homeOnly == visit) return;
                            homeOnly = visit;
                            reload();
                          },
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              vertical: 12,
                              horizontal: 4,
                            ),
                            child: Column(
                              children: [
                                Icon(
                                  visit
                                      ? Icons.home_outlined
                                      : Icons.storefront_rounded,
                                  color: homeOnly == visit ? paper : ink,
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  visit ? 'Home visits' : 'At a business',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontWeight: FontWeight.w700,
                                    color: homeOnly == visit ? paper : ink,
                                  ),
                                ),
                                Text(
                                  visit ? 'They come to you' : 'You go to them',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 12,
                                    color: homeOnly == visit ? paper : muted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: TextField(
            controller: search,
            style: const TextStyle(fontSize: 15),
            textInputAction: TextInputAction.search,
            onSubmitted: (_) => reload(),
            onChanged: (_) {
              debounce?.cancel();
              debounce = Timer(const Duration(milliseconds: 300), reload);
              setState(() {});
            },
            decoration: InputDecoration(
              hintText: 'Service, business or area',
              prefixIcon: const Icon(Icons.search, color: accent),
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
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 18, 14, 0),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final k in ['', ...categories.keys])
                Expanded(
                  child: Semantics(
                    button: true,
                    selected: filter == k,
                    child: InkWell(
                      onTap: () {
                        FocusScope.of(context).unfocus();
                        filter = filter == k ? '' : k;
                        reload();
                      },
                      borderRadius: BorderRadius.circular(14),
                      child: Column(
                        children: [
                          AnimatedContainer(
                            duration: const Duration(milliseconds: 180),
                            width: 49,
                            height: 49,
                            decoration: BoxDecoration(
                              color: filter == k ? ink : fog,
                              borderRadius: BorderRadius.circular(17),
                            ),
                            child: Icon(
                              categories[k]?.$2 ?? Icons.grid_view_rounded,
                              size: 22,
                              color: filter == k ? paper : ink,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            categories[k]?.$1 ?? 'All',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: filter == k
                                  ? FontWeight.w800
                                  : FontWeight.w500,
                              color: filter == k ? ink : muted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 10),
          child: Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                search.text.trim().isEmpty
                    ? filter.isEmpty
                          ? (homeOnly
                                ? 'Home visits in Hawassa'
                                : 'Businesses in Hawassa')
                          : categories[filter]!.$5
                    : 'Search results',
                style: heading,
              ),
            ],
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
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 18),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(20),
          boxShadow: const [
            BoxShadow(
              color: Color(0x11181822),
              offset: Offset(0, 5),
              blurRadius: 18,
            ),
          ],
        ),
        child: Material(
          color: paper,
          clipBehavior: Clip.antiAlias,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
            side: const BorderSide(color: line),
          ),
          child: InkWell(
            child: Column(
              children: [
                cover(widget.api, b),
                Padding(
                  padding: const EdgeInsets.all(15),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Flexible(
                                  child: Text(
                                    b['name'],
                                    style: title,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                const SizedBox(width: 5),
                                const Icon(
                                  Icons.verified_rounded,
                                  size: 16,
                                  color: accent,
                                  semanticLabel: 'Verified',
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              "${b['homeVisits'] == true ? 'Home visits · ' : ''}${b['area'] ?? b['address'] ?? 'Hawassa'}",
                              style: small,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            if (b['fromPrice'] != null)
                              Padding(
                                padding: const EdgeInsets.only(top: 6),
                                child: Text(
                                  b['fromPrice'],
                                  style: small.copyWith(
                                    color: ink,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      const CircleAvatar(
                        radius: 20,
                        backgroundColor: ink,
                        child: Icon(
                          Icons.arrow_outward_rounded,
                          color: paper,
                          size: 19,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            onTap: () async {
              FocusScope.of(context).unfocus();
              final ok = await open<bool>(context, Profile(widget.api, b));
              if (mounted && ok == true) widget.booked();
            },
          ),
        ),
      ),
    );
  }
}

List<Data> teamFor(Data branch, Data service) => rows(
  branch['providers'],
).where((p) => service['providerIds'].contains(p['id'])).toList();

String cost(Data s) =>
    s['price'] == null ? 'Ask for price' : "${s['price']} ${s['currency']}";

class Profile extends StatefulWidget {
  final CustomerApi api;
  final Data business;
  final Data? favorite;
  const Profile(this.api, this.business, {super.key, this.favorite});
  @override
  State<Profile> createState() => _ProfileState();
}

class _ProfileState extends State<Profile> {
  int? index;
  late String? selectedPerson = widget.favorite?['kind'] == 'provider'
      ? widget.favorite!['id']
      : null;
  late String? selectedService = widget.favorite?['kind'] == 'service'
      ? widget.favorite!['id']
      : null;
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
          final current =
              index ??
              math.max(
                0,
                branches.indexWhere(
                  (x) => x['id'] == widget.favorite?['branchId'],
                ),
              );
          final branch = branches[current];
          final people = rows(branch['providers']);
          final services = rows(branch['services'])
              .where(
                (s) =>
                    (selectedPerson == null ||
                        s['providerIds'].contains(selectedPerson)) &&
                    (selectedService == null || s['id'] == selectedService),
              )
              .toList();
          return ListView(
            padding: gutter,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(20),
                child: cover(widget.api, {
                  ...b,
                  'coverId':
                      rows(b['gallery'] ?? []).firstOrNull?['id'] ??
                      widget.business['coverId'] ??
                      rows(branch['providers']).firstOrNull?['photoId'],
                }, detail: true),
              ),
              gap,
              Row(
                children: [
                  Flexible(
                    child: Text(
                      b['name'],
                      style: heading.copyWith(fontSize: 25),
                    ),
                  ),
                  const SizedBox(width: 6),
                  const Icon(
                    Icons.verified_rounded,
                    color: accent,
                    size: 18,
                    semanticLabel: 'Verified',
                  ),
                ],
              ),
              if (b['description'] != null)
                Text(b['description'], style: small),
              gap,
              if (branches.length > 1)
                DropdownButtonFormField<int>(
                  initialValue: current,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Branch'),
                  items: [
                    for (final (i, item) in branches.indexed)
                      DropdownMenuItem(value: i, child: Text(item['name'])),
                  ],
                  onChanged: (v) => setState(() {
                    index = v!;
                    selectedPerson = null;
                    selectedService = null;
                  }),
                ),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.place_outlined),
                title: Text(
                  b['homeVisits'] == true
                      ? "Home visits · ${branch['area']}"
                      : branch['name'],
                ),
                subtitle: Text(
                  [
                    branch['address'],
                    if (b['homeVisits'] != true) b['phone'],
                  ].whereType<String>().join('\n'),
                ),
              ),
              gap,
              portfolio(widget.api, b, branch),
              if (selectedPerson != null || selectedService != null)
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    onPressed: () => setState(() {
                      selectedPerson = null;
                      selectedService = null;
                    }),
                    icon: const Icon(Icons.close),
                    label: const Text('Show all services'),
                  ),
                ),
              Text(categories[b['category']]!.$5, style: heading),
              gap,
              if (services.isEmpty) feedbackBox('No services listed yet.'),
              for (final s in services) service(b, branch, s),
              if (people.isNotEmpty) ...[
                gap,
                const Text('Meet your professionals', style: heading),
                for (final person in people)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: portrait(widget.api, person),
                    title: Text(person['displayName']),
                    selected: person['id'] == selectedPerson,
                    subtitle: Text(
                      [
                        person['specialty'] ?? categories[b['category']]!.$4,
                        person['bio'],
                        'See services',
                      ].whereType<String>().join(' · '),
                    ),
                    trailing: Heart(widget.api, 'provider', person),
                    onTap: () => setState(() {
                      selectedPerson = person['id'] == selectedPerson
                          ? null
                          : person['id'];
                      selectedService = null;
                    }),
                  ),
              ],
            ],
          );
        },
      ),
    ),
  );
  Widget service(Data b, Data branch, Data s) {
    final payment = quote(s);
    final providers = teamFor(branch, s);
    if (payment == null) providers.clear();
    if (selectedPerson != null) {
      providers.removeWhere((p) => p['id'] != selectedPerson);
    }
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
                  const SizedBox(height: 4),
                  if (s['description'] != null)
                    Text(s['description'], style: small),
                  Text(
                    providers.isEmpty
                        ? payment == null
                              ? 'Call the branch for a price'
                              : 'Currently unavailable'
                        : "${s['durationMinutes']} min   ·   ${cost(s)}",
                    style: small.copyWith(color: accent),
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
            Heart(widget.api, 'service', s),
            if (providers.isNotEmpty)
              const CircleAvatar(
                radius: 17,
                backgroundColor: blush,
                child: Icon(
                  Icons.arrow_forward_rounded,
                  color: accent,
                  size: 18,
                ),
              ),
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
