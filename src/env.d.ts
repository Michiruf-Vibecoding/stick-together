/// <reference types="vite/client" />
interface ImportMetaEnv {
    /** The public key (pk_pub_...) of the PurrNet project whose rooms a released page uses. See .env.production. */
    readonly VITE_PURRNET_PROJECT?: string;
}
