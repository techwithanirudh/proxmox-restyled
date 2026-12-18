/** A file from `public/`, on whatever path the site is served from. */
export const asset = (file: string) => `${import.meta.env.BASE_URL}${file}`;
