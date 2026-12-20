// Allowed: a view story whose meta sets both widths.
const meta = {
  title: "Alpha list",
  parameters: { screenshot: { widths: [390, 1280] } },
} satisfies object;

export default meta;

// Allowed: a story that repeats both widths.
export const Repeated = {
  parameters: { screenshot: { widths: [390, 1280] } },
};

// Forbidden: a view story that falls back to the natural size.
export const Natural = {
  parameters: { screenshot: { widths: "natural" } },
};
