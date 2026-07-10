/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/** @type {import("next").NextConfig} */


const config = {
    typescript: {
        ignoreBuildErrors: true,
    },
    serverExternalPackages: ['@xenova/transformers', 'onnxruntime-node'],
    experimental: {
        outputFileTracingIncludes: {
            "/**/*": ["./node_modules/**/*.wasm", "./node_modules/**/*.so", "./node_modules/**/*.node"],
        },
    },
};

export default config;
