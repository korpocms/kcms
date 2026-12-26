import {
  type PointerEvent,
  type ReactElement,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import {
  cut,
  picture,
  pictureWidth,
  pictureX,
  pictureY,
  rest,
  shade,
  stage,
  clear,
} from "./atom-image-crop.css.ts";

/**
 * A square cut of a picture, in the picture's pixels from its top start
 * corner.
 */
export type ImageCrop = {
  readonly x: number;
  readonly y: number;
  readonly size: number;
};

/** How far zoom goes: the smallest cut is the shorter side divided by it. */
export const MAX_ZOOM = 5;

/** How far a key press moves, as a share of the cut. */
const STEP = 0.05;

/**
 * A fixed square showing the cut of a picture of width by height pixels,
 * with the rest of the picture faded around it: a drag moves the picture
 * behind the square, a pinch or the mouse wheel
 * zooms; while it has focus, the arrow keys move and + and - zoom. label
 * names it for assistive technology and should say how to move it;
 * roleDescription says what it is instead of "button", such as
 * "Bildausschnitt".
 * Every change reports a cut that stays within the picture.
 */
export function AtomImageCrop(props: {
  src: string;
  alt: string;
  width: number;
  height: number;
  crop: ImageCrop;
  label: string;
  roleDescription: string;
  onCropChange: (crop: ImageCrop) => void;
}): ReactElement {
  const { width, height, crop, onCropChange } = props;
  const stageRef = useRef<HTMLButtonElement>(null);
  const cutRef = useRef<HTMLDivElement>(null);
  // Pointers down on the square, by ID, and the cut when they went down.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    crop: ImageCrop;
    points: Map<number, { x: number; y: number }>;
  } | null>(null);
  const latest = useRef({ crop, onCropChange, width, height });
  latest.current = { crop, onCropChange, width, height };

  // The picture's place depends on the cut, which no token holds.
  useLayoutEffect(() => {
    const element = stageRef.current;
    if (element === null) {
      return;
    }
    const values: [string, string][] = [
      [pictureX, `${(-crop.x / crop.size) * 100}%`],
      [pictureY, `${(-crop.y / crop.size) * 100}%`],
      [pictureWidth, `${(width / crop.size) * 100}%`],
    ];
    for (const [variable, value] of values) {
      element.style.setProperty(propertyOf(variable), value);
    }
  }, [width, crop]);

  // The wheel zooms instead of scrolling the page, which React's passive
  // wheel handler cannot prevent.
  useEffect(() => {
    const element = stageRef.current;
    if (element === null) {
      return;
    }
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const now = latest.current;
      now.onCropChange(
        zoomedCrop(
          now.crop,
          now.crop.size * Math.exp(event.deltaY * 0.002),
          now.width,
          now.height,
        ),
      );
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, []);

  const down = (event: PointerEvent<HTMLElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    gesture.current = {
      crop: latest.current.crop,
      points: new Map(pointers.current),
    };
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const box = cutRef.current;
    const start = gesture.current;
    if (
      box === null ||
      start === null ||
      !pointers.current.has(event.pointerId)
    ) {
      return;
    }
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const before = [...start.points.values()];
    const now = [...pointers.current.values()];
    // Screen pixels to picture pixels at the cut the gesture began with.
    const scale = start.crop.size / box.clientWidth;
    const [first, second] = before;
    const [firstNow, secondNow] = now;
    if (first === undefined || firstNow === undefined) {
      return;
    }
    if (second !== undefined && secondNow !== undefined) {
      const spread = distance(first, second) / distance(firstNow, secondNow);
      onCropChange(
        zoomedCrop(start.crop, start.crop.size * spread, width, height),
      );
      return;
    }
    onCropChange(
      clampedCrop(
        {
          ...start.crop,
          x: start.crop.x - (firstNow.x - first.x) * scale,
          y: start.crop.y - (firstNow.y - first.y) * scale,
        },
        width,
        height,
      ),
    );
  };
  const up = (event: PointerEvent<HTMLElement>) => {
    pointers.current.delete(event.pointerId);
    // The remaining finger starts a new drag from where things are now.
    gesture.current =
      pointers.current.size === 0
        ? null
        : { crop: latest.current.crop, points: new Map(pointers.current) };
  };
  const moves: Readonly<Record<string, readonly [number, number]>> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };

  return (
    // A native button for focus; the role description says it is no
    // button to press.
    <button
      ref={stageRef}
      type="button"
      className={stage}
      aria-roledescription={props.roleDescription}
      aria-label={props.label}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={(event) => {
        const by = moves[event.key];
        const step = crop.size * STEP;
        if (by !== undefined) {
          event.preventDefault();
          onCropChange(
            clampedCrop(
              { ...crop, x: crop.x + by[0] * step, y: crop.y + by[1] * step },
              width,
              height,
            ),
          );
        } else if (event.key === "+" || event.key === "-") {
          event.preventDefault();
          const factor = event.key === "+" ? 1 - STEP * 2 : 1 + STEP * 2;
          onCropChange(zoomedCrop(crop, crop.size * factor, width, height));
        }
      }}
    >
      <div ref={cutRef} className={cut}>
        <img className={rest} src={props.src} alt="" draggable={false} />
        <div className={shade} />
        <div className={clear}>
          <img
            className={picture}
            src={props.src}
            alt={props.alt}
            draggable={false}
          />
        </div>
      </div>
    </button>
  );
}

/**
 * The cut at size picture pixels around the same middle, within a
 * picture of width by height pixels and between the whole shorter side
 * and that side divided by MAX_ZOOM.
 */
export function zoomedCrop(
  crop: ImageCrop,
  size: number,
  width: number,
  height: number,
): ImageCrop {
  const middleX = crop.x + crop.size / 2;
  const middleY = crop.y + crop.size / 2;
  const shorter = Math.min(width, height);
  const bounded = Math.min(Math.max(size, shorter / MAX_ZOOM), shorter);
  return clampedCrop(
    { x: middleX - bounded / 2, y: middleY - bounded / 2, size: bounded },
    width,
    height,
  );
}

function clampedCrop(
  crop: ImageCrop,
  width: number,
  height: number,
): ImageCrop {
  return {
    x: Math.min(Math.max(crop.x, 0), width - crop.size),
    y: Math.min(Math.max(crop.y, 0), height - crop.size),
    size: crop.size,
  };
}

function distance(
  a: { readonly x: number; readonly y: number },
  b: { readonly x: number; readonly y: number },
): number {
  return Math.hypot(a.x - b.x, a.y - b.y) || 1;
}

function propertyOf(variable: string): string {
  return variable.replace(/^var\((--[^,)]+).*$/, "$1");
}
