"use server";

import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { managePhoto } from "@/modules/directory/photos";

export async function savePortrait(employeeId: string, photo: File) {
  try {
    const form = new FormData();
    form.set("kind", "PORTRAIT");
    form.set("employeeId", employeeId);
    form.set("photo", photo);
    await managePhoto((await requireUser()).id, form);
    return null;
  } catch (error) {
    return error instanceof AppError ? error.message : "Unable to save the portrait. Please try again.";
  }
}
