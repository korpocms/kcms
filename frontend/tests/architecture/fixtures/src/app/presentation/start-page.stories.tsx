declare const preview: { meta(input: object): object };

// Allowed: a page story whose CSF factory meta sets both widths.
const meta = preview.meta({
  title: "Pages/Start",
  parameters: { screenshot: { widths: [1280, 390] } },
});

export default meta;
