import * as THREE from "three";
import type { RuntimeBook } from "./ShelfEngine";
import { STRIPE_ASSET_ROOT, stripeAssetUrl, type StripeBookAsset } from "./stripe-assets";
import { addStripeFoilBlend, stripeFoilSettings } from "./stripe-foil";

const stripeBookCoverFacingRotationY = -Math.PI / 2;

/** Owns the optional archive's shared geometry and textures for one shelf. */
export class StripeArchive {
  loaded = 0;
  failures = 0;
  private disposed = false;
  private stripeTextureCache = new Map<string, Promise<THREE.Texture | null>>();
  private stripeTextures = new Set<THREE.Texture>();
  private stripeGeometry: THREE.BufferGeometry | null = null;
  private stripeGeometrySize = new THREE.Vector3();
  private books: RuntimeBook[];
  private renderer: THREE.WebGLRenderer;
  private onChange: () => void;
  private onStatus: (message: string) => void;

  constructor(books: RuntimeBook[], renderer: THREE.WebGLRenderer, onChange: () => void, onStatus: (message: string) => void) {
    this.books = books;
    this.renderer = renderer;
    this.onChange = onChange;
    this.onStatus = onStatus;
  }

  async load() {
    try {
      this.onStatus("Finishing the shelf");
      const [booksResponse, objResponse] = await Promise.all([
        fetch(`${STRIPE_ASSET_ROOT}/books.json`),
        fetch(`${STRIPE_ASSET_ROOT}/mesh/stripe-press-book.obj`),
      ]);
      if (!booksResponse.ok || !objResponse.ok) {
        throw new Error("Stripe Press asset archive unavailable");
      }
      const bookAssets = (await booksResponse.json()) as StripeBookAsset[];
      const { OBJLoader } = await import("three/addons/loaders/OBJLoader.js");
      const parsed = new OBJLoader().parse(await objResponse.text());
      const sourceMesh = parsed.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh);
      if (!sourceMesh) throw new Error("Shared book mesh unavailable");

      // Normalize the imported asset once. Every edition then shares a centered
      // canonical mesh while presentation rotation remains on its wrapper.
      const geometry = sourceMesh.geometry.clone();
      geometry.computeBoundingBox();
      if (!geometry.boundingBox) throw new Error("Shared book bounds unavailable");
      geometry.boundingBox.getSize(this.stripeGeometrySize);
      if (this.stripeGeometrySize.x <= 0 || this.stripeGeometrySize.y <= 0 || this.stripeGeometrySize.z <= 0) {
        throw new Error("Shared book bounds are invalid");
      }
      const geometryCenter = geometry.boundingBox.getCenter(new THREE.Vector3());
      geometry.translate(-geometryCenter.x, -geometryCenter.y, -geometryCenter.z);
      geometry.computeBoundingBox();
      if (this.disposed) {
        geometry.dispose();
        return;
      }
      this.stripeGeometry = geometry;
      await Promise.allSettled(bookAssets.map((bookAsset) => this.loadStripeBook(bookAsset)));
      this.onStatus(`${this.books.length} volumes ready`);
    } catch {
      this.onStatus(`${this.books.length} volumes ready`);
    }
  }

  private textureFor(reference: { local_file: string | null } | undefined, color = false) {
    if (!reference?.local_file) {
      return Promise.resolve<THREE.Texture | null>(null);
    }
    const key = reference.local_file;
    const cached = this.stripeTextureCache.get(key);
    if (cached) return cached;

    const promise = new THREE.TextureLoader()
      .loadAsync(stripeAssetUrl(key))
      .then((texture) => {
        if (this.disposed) {
          texture.dispose();
          return null;
        }
        texture.name = key;
        texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        this.stripeTextures.add(texture);
        return texture;
      })
      .catch(() => null);
    this.stripeTextureCache.set(key, promise);
    return promise;
  }

  private async loadStripeBook(bookAsset: StripeBookAsset) {
    const runtime = this.books.find((book) => book.data.id === bookAsset.slug);
    if (!runtime || !this.stripeGeometry) return;

    try {
      const [diffuse, bump, foil] = await Promise.all([
        this.textureFor(bookAsset.textures.diffuseMapCustom, true),
        this.textureFor(bookAsset.textures.bumpMapCustom ?? bookAsset.textures.bumpMapBase),
        this.textureFor(bookAsset.textures.foilMap),
      ]);
      if (!diffuse || this.disposed) {
        throw new Error(`Missing cover texture for ${bookAsset.slug}`);
      }

      const foilSettings = stripeFoilSettings(bookAsset.material);
      const material = new THREE.MeshPhysicalMaterial({
        name: `stripePressMaterial:${bookAsset.slug}`,
        map: diffuse,
        bumpMap: bump,
        bumpScale: Number(bookAsset.material.bumpScaleCustom ?? 0.035),
        metalnessMap: foil,
        metalness: foil ? 0.22 : 0.04,
        roughness: 0.68,
        clearcoat: 0.12,
        clearcoatRoughness: 0.55,
      });
      if (foil && foilSettings.enabled) {
        material.onBeforeCompile = (shader) => {
          shader.uniforms.stripeFoilMap = { value: foil };
          shader.uniforms.stripeFoilOpacity = {
            value: foilSettings.opacity,
          };
          shader.uniforms.stripeFoilDetail = {
            value: foilSettings.detail,
          };
          shader.fragmentShader = addStripeFoilBlend(shader.fragmentShader);
        };
        material.customProgramCacheKey = () => "stripe-colored-foil-v1";
        material.userData.stripeFoil = {
          opacity: foilSettings.opacity,
          detail: foilSettings.detail,
        };
      }
      const mesh = new THREE.Mesh(this.stripeGeometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const root = new THREE.Group();
      root.name = `stripePressEdition:${bookAsset.slug}`;
      root.add(mesh);
      root.rotation.y = stripeBookCoverFacingRotationY;

      const targetWidth = 1.31 + ((runtime.index % 5) - 2) * 0.018;
      root.scale.set(
        runtime.data.thickness / this.stripeGeometrySize.x,
        runtime.data.height / this.stripeGeometrySize.y,
        targetWidth / this.stripeGeometrySize.z
      );
      root.updateMatrixWorld(true);
      root.userData.displaySize = {
        width: targetWidth,
        height: runtime.data.height,
        thickness: runtime.data.thickness,
      };
      root.userData.coverFacing = "+Z";

      runtime.assetHolder.add(root);
      runtime.physical.visible = false;
      runtime.titleDecal.visible = false;
      runtime.textures.forEach((texture) => texture.dispose());
      runtime.textures.length = 0;
      this.loaded += 1;
      this.onChange();
    } catch {
      this.failures += 1;
    }
  }

  dispose() {
    this.disposed = true;
    this.stripeTextures.forEach((texture) => texture.dispose());
    this.stripeTextureCache.clear();
    this.stripeTextures.clear();
    this.stripeGeometry?.dispose();
    this.stripeGeometry = null;
  }
}
