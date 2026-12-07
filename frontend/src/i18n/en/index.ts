import type { Translation } from "../types";
import { account } from "./account";
import { admin } from "./admin";
import { browse } from "./browse";
import { comments } from "./comments";
import { common } from "./common";
import { doc } from "./doc";
import { errors } from "./errors";
import { settings } from "./settings";

// The English catalog is the source: every other language has its keys.
export const en = { account, admin, browse, comments, common, doc, errors, settings };

export type Catalog = { [N in keyof typeof en]: Translation<(typeof en)[N]> };
