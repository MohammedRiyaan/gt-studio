// The library has no description of the parts we use, so TypeScript needs this one.
declare module "libheif-js/libheif-wasm/libheif-bundle.mjs" {
  type HeifImage = {
    is_primary(): boolean;
    get_width(): number;
    get_height(): number;
    display(target: ImageData, onDone: (result: ImageData | null) => void): void;
    free(): void;
  };
  export default function startLibheif(): {
    HeifDecoder: new () => { decode(file: Uint8Array): HeifImage[] };
  };
}
