import {
  Beer,
  BedDouble,
  BookOpen,
  Utensils,
  GraduationCap,
  GripVertical,
  Handshake,
  Heart,
  Music,
  Swords,
  TreeDeciduous,
  Trophy,
  Cake,
  BriefcaseBusiness,
  Camera,
  Calendar,
  ChartLine,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  CircleExclamationPoint,
  Clock,
  Ellipsis,
  Download,
  House,
  File,
  Folder,
  Globe,
  ImageUp,
  Images,
  Info,
  Link,
  List,
  ListFilter,
  Lock,
  Mail,
  MailCheck,
  MapPin,
  MapPinHouse,
  Maximize2,
  Menu,
  Minus,
  Phone,
  Plus,
  Search,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Table,
  Upload,
  User,
  UserPlus,
  Users,
  X,
} from "lucide";
import type { IconGlyph, IconNode } from "./icon-glyph.ts";

/**
 * The SVG elements AtomIcon can draw, as in IconNode.
 */
const ELEMENTS: ReadonlySet<string> = new Set([
  "path",
  "circle",
  "ellipse",
  "line",
  "polygon",
  "polyline",
  "rect",
]);

/**
 * The glyphs of the design system, named by what they show. The drawings
 * come from Lucide (lucide.dev, ISC licence); Lucide itself stays an
 * implementation detail of this file.
 */
export const glyphs: {
  readonly cake: IconGlyph;
  readonly calendar: IconGlyph;
  readonly list: IconGlyph;
  readonly check: IconGlyph;
  readonly alertCircle: IconGlyph;
  readonly plus: IconGlyph;
  readonly info: IconGlyph;
  readonly more: IconGlyph;
  readonly grip: IconGlyph;
  readonly chevronLeft: IconGlyph;
  readonly chevronRight: IconGlyph;
  readonly chevronDown: IconGlyph;
  readonly chevronUp: IconGlyph;
  readonly chevronUpDown: IconGlyph;
  readonly minus: IconGlyph;
  readonly filter: IconGlyph;
  readonly search: IconGlyph;
  readonly user: IconGlyph;
  readonly userPlus: IconGlyph;
  readonly shieldCheck: IconGlyph;
  readonly link: IconGlyph;
  readonly briefcase: IconGlyph;
  readonly star: IconGlyph;
  readonly mail: IconGlyph;
  readonly phone: IconGlyph;
  readonly download: IconGlyph;
  readonly imageUp: IconGlyph;
  readonly images: IconGlyph;
  readonly globe: IconGlyph;
  readonly home: IconGlyph;
  readonly people: IconGlyph;
  readonly sliders: IconGlyph;
  readonly server: IconGlyph;
  readonly menu: IconGlyph;
  readonly close: IconGlyph;
  readonly expand: IconGlyph;
  readonly clock: IconGlyph;
  readonly folder: IconGlyph;
  readonly document: IconGlyph;
  readonly upload: IconGlyph;
  readonly lock: IconGlyph;
  readonly chart: IconGlyph;
  readonly table: IconGlyph;
  readonly camera: IconGlyph;
  readonly mailCheck: IconGlyph;
  readonly mapPin: IconGlyph;
  readonly mapPinHouse: IconGlyph;
  readonly beer: IconGlyph;
  readonly bed: IconGlyph;
  readonly book: IconGlyph;
  readonly cutlery: IconGlyph;
  readonly graduationCap: IconGlyph;
  readonly handshake: IconGlyph;
  readonly heart: IconGlyph;
  readonly music: IconGlyph;
  readonly swords: IconGlyph;
  readonly tree: IconGlyph;
  readonly trophy: IconGlyph;
} = {
  cake: glyph("cake", Cake),
  calendar: glyph("calendar", Calendar),
  list: glyph("list", List),
  check: glyph("check", Check),
  chevronUp: glyph("chevron-up", ChevronUp),
  chevronUpDown: glyph("chevron-up-down", ChevronsUpDown),
  minus: glyph("minus", Minus),
  filter: glyph("filter", ListFilter),
  alertCircle: glyph("alert-circle", CircleExclamationPoint),
  plus: glyph("plus", Plus),
  info: glyph("info", Info),
  more: glyph("more", Ellipsis),
  grip: glyph("grip", GripVertical),
  chevronLeft: glyph("chevron-left", ChevronLeft),
  chevronRight: glyph("chevron-right", ChevronRight),
  chevronDown: glyph("chevron-down", ChevronDown),
  search: glyph("search", Search),
  user: glyph("user", User),
  userPlus: glyph("user-plus", UserPlus),
  shieldCheck: glyph("shield-check", ShieldCheck),
  link: glyph("link", Link),
  briefcase: glyph("briefcase", BriefcaseBusiness),
  star: glyph("star", Star),
  mail: glyph("mail", Mail),
  phone: glyph("phone", Phone),
  download: glyph("download", Download),
  imageUp: glyph("image-up", ImageUp),
  images: glyph("images", Images),
  globe: glyph("globe", Globe),
  home: glyph("home", House),
  people: glyph("people", Users),
  sliders: glyph("sliders", SlidersHorizontal),
  server: glyph("server", Server),
  menu: glyph("menu", Menu),
  close: glyph("close", X),
  expand: glyph("expand", Maximize2),
  clock: glyph("clock", Clock),
  folder: glyph("folder", Folder),
  document: glyph("document", File),
  upload: glyph("upload", Upload),
  lock: glyph("lock", Lock),
  chart: glyph("chart", ChartLine),
  table: glyph("table", Table),
  camera: glyph("camera", Camera),
  mailCheck: glyph("mail-check", MailCheck),
  mapPin: glyph("map-pin", MapPin),
  mapPinHouse: glyph("map-pin-house", MapPinHouse),
  beer: glyph("beer", Beer),
  bed: glyph("bed", BedDouble),
  book: glyph("book", BookOpen),
  cutlery: glyph("cutlery", Utensils),
  graduationCap: glyph("graduation-cap", GraduationCap),
  handshake: glyph("handshake", Handshake),
  heart: glyph("heart", Heart),
  music: glyph("music", Music),
  swords: glyph("swords", Swords),
  tree: glyph("tree", TreeDeciduous),
  trophy: glyph("trophy", Trophy),
};

/**
 * Converts a Lucide drawing into a glyph: every element must be one AtomIcon
 * can draw, and every attribute becomes a string.
 */
function glyph(
  name: string,
  lucideNodes: readonly (readonly [
    string,
    Readonly<Record<string, string | number | undefined>>,
  ])[],
): IconGlyph {
  const nodes = lucideNodes.map(([element, attributes]): IconNode => {
    if (!isIconElement(element)) {
      throw new Error(`Glyph "${name}" uses the unsupported <${element}>.`);
    }
    const strings: Record<string, string> = {};
    for (const [key, value] of Object.entries(attributes)) {
      if (value !== undefined) {
        strings[key] = String(value);
      }
    }
    return [element, strings];
  });
  return { name, nodes, __brand: "IconGlyph" };
}

function isIconElement(element: string): element is IconNode[0] {
  return ELEMENTS.has(element);
}
