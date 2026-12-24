/**
 * Pictures drawn for the stories, each a landscape in its own colours, so
 * no photo of anyone is needed.
 */
export function storyPicture(index: number): string {
  const colours = [
    ["87a9c9", "5d8a5b"],
    ["c98787", "8a6a5b"],
    ["b7a0d6", "4f6f8f"],
    ["d6c3a0", "7a8f4f"],
    ["9fc5b8", "6b5b8a"],
  ] as const;
  const [sky, land] = colours[index % colours.length] ?? colours[0];
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Crect width='300' height='200' fill='%23${sky}'/%3E%3Cpath d='M0 150 Q75 100 150 150 T300 140 V200 H0Z' fill='%23${land}'/%3E%3C/svg%3E`;
}
