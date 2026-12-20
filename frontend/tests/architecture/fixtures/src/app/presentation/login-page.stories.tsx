// Forbidden: a page story whose meta keeps the natural size.
const meta = {
  title: "Pages/Login",
  parameters: { layout: "fullscreen" },
};

export default meta;

// Forbidden: a page story that narrows the widths.
export const Phone = {
  parameters: { screenshot: { widths: [390] } },
};
