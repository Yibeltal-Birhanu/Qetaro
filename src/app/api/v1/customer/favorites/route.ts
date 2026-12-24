import { requireCustomer } from "@/lib/auth";
import { apiError, apiJson, parseJson } from "@/lib/http";
import { favoriteInput, favorites, setFavorite } from "@/modules/directory/favorites";

export async function GET(request: Request) {
  try {
    const user = await requireCustomer();
    return apiJson(request, { favorites: await favorites(user.id) });
  } catch (error) { return apiError(request, error); }
}

export async function POST(request: Request) {
  try {
    const user = await requireCustomer();
    await setFavorite(user.id, await parseJson(request, favoriteInput));
    return apiJson(request, { favorites: await favorites(user.id) });
  } catch (error) { return apiError(request, error); }
}
