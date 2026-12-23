// Next.js кеширане — в Astro версията няма нужда (новото сглобяване се пуска от lib/publish.ts).
export const unstable_noStore = () => {};
export const revalidatePath = (_p?: string, _t?: string) => {};
export const revalidateTag = (_t?: string) => {};
