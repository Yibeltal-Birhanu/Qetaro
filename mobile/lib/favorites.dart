part of 'main.dart';

Widget photo(
  CustomerApi api,
  String id, {
  BoxFit fit = BoxFit.cover,
  Widget? fallback,
}) => Image.network(
  api.origin.resolve('/api/v1/photos/$id').toString(),
  fit: fit,
  errorBuilder: (_, _, _) =>
      fallback ?? const Center(child: Icon(Icons.image_not_supported_outlined)),
);

Widget portrait(CustomerApi api, Data person) {
  final initials = avatar(person['displayName']);
  return person['photoId'] == null
      ? initials
      : ClipOval(
          child: SizedBox.square(
            dimension: 46,
            child: photo(api, person['photoId'], fallback: initials),
          ),
        );
}

class Heart extends StatefulWidget {
  final CustomerApi api;
  final String kind;
  final Data item;
  const Heart(this.api, this.kind, this.item, {super.key});
  @override
  State<Heart> createState() => _HeartState();
}

class _HeartState extends State<Heart> {
  bool busy = false;
  Future<void> toggle() async {
    final api = widget.api;
    if (busy) return;
    setState(() => busy = true);
    try {
      if (api.user.value == null) await open<bool>(context, SignIn(api));
      if (!mounted || api.user.value == null) return;
      await api.toggleFavorite(widget.kind, widget.item['id']);
    } on Failure catch (e) {
      if (mounted) notice(context, e);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (widget.item['id'] == null) return const SizedBox.shrink();
    return ValueListenableBuilder<List<Data>>(
      valueListenable: widget.api.saved,
      builder: (context, items, _) {
        final active = widget.api.isSaved(widget.kind, widget.item['id']);
        final name = widget.item['name'] ?? widget.item['displayName'];
        return IconButton(
          tooltip: active ? 'Remove $name from favorites' : 'Save $name',
          onPressed: busy ? null : toggle,
          icon: busy
              ? const SizedBox.square(
                  dimension: 17,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : Icon(
                  active ? Icons.favorite : Icons.favorite_border,
                  color: active ? accent : ink,
                ),
        );
      },
    );
  }
}

class Favorites extends StatelessWidget {
  final CustomerApi api;
  final VoidCallback booked;
  const Favorites(this.api, this.booked, {super.key});
  @override
  Widget build(BuildContext context) => ValueListenableBuilder<Data?>(
    valueListenable: api.user,
    builder: (context, user, _) => ValueListenableBuilder<List<Data>>(
      valueListenable: api.saved,
      builder: (context, items, _) => RefreshIndicator(
        onRefresh: api.refreshFavorites,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: gutter,
          children: [
            const Text(
              'Favorites',
              textAlign: TextAlign.center,
              style: heading,
            ),
            gap,
            if (user == null) ...[
              feedbackBox(
                'Sign in to save your favorite businesses, services and professionals.',
                icon: Icons.favorite_border,
              ),
              FilledButton(
                onPressed: () => open<bool>(context, SignIn(api)),
                child: const Text('Sign in or register'),
              ),
            ] else if (api.savedError != null)
              feedbackBox(api.savedError!, retry: api.refreshFavorites)
            else if (items.isEmpty)
              feedbackBox(
                'Tap a heart on a business, service or professional to save it here.',
                icon: Icons.favorite_border,
              )
            else
              for (final group in [
                ('business', 'Businesses'),
                ('service', 'Services'),
                ('provider', 'Professionals'),
              ])
                if (items.any((item) => item['kind'] == group.$1)) ...[
                  gap,
                  Text(group.$2, style: title),
                  for (final item in items.where(
                    (item) => item['kind'] == group.$1,
                  ))
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: group.$1 == 'provider'
                          ? portrait(api, {
                              ...item,
                              'displayName': item['name'],
                            })
                          : CircleAvatar(
                              backgroundColor: blush,
                              child: Icon(
                                group.$1 == 'business'
                                    ? Icons.storefront_outlined
                                    : Icons.room_service_outlined,
                                color: accent,
                              ),
                            ),
                      title: Text(item['name'], style: title),
                      subtitle: Text(
                        group.$1 == 'business'
                            ? 'Open profile'
                            : item['business']['name'],
                      ),
                      trailing: Heart(api, group.$1, item),
                      onTap: () async {
                        final ok = await open<bool>(
                          context,
                          Profile(api, item['business'], favorite: item),
                        );
                        if (ok == true) booked();
                      },
                    ),
                ],
          ],
        ),
      ),
    ),
  );
}

Widget portfolio(CustomerApi api, Data b, Data branch) {
  final gallery = rows(b['gallery'] ?? []);
  if (gallery.isEmpty) return const SizedBox.shrink();
  return Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        b['homeVisits'] == true ? 'Portfolio' : 'Work & space',
        style: heading,
      ),
      gap,
      SizedBox(
        height: 155,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: gallery.length,
          separatorBuilder: (_, _) => const SizedBox(width: 10),
          itemBuilder: (context, i) {
            final p = gallery[i];
            final person = rows(
              branch['providers'],
            ).where((x) => x['id'] == p['employeeId']).firstOrNull;
            final label = [
              person?['displayName'] ?? (p['kind'] == 'SHOP' ? 'Shop' : 'Work'),
              p['caption'],
            ].whereType<String>().where((s) => s.isNotEmpty).join(' · ');
            return SizedBox(
              width: 164,
              child: InkWell(
                onTap: () => open<void>(
                  context,
                  Scaffold(
                    appBar: AppBar(title: Text(b['name'])),
                    body: SafeArea(
                      child: Column(
                        children: [
                          Expanded(
                            child: InteractiveViewer(
                              maxScale: 5,
                              child: Center(
                                child: photo(api, p['id'], fit: BoxFit.contain),
                              ),
                            ),
                          ),
                          Padding(
                            padding: gutter,
                            child: Text(label, style: title),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(15),
                      child: SizedBox(height: 122, child: photo(api, p['id'])),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: small,
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      ),
      gap,
    ],
  );
}
