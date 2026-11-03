import 'server-only';
import {cache} from 'react';
import {scanLocalProductImages} from './product-image-files';
export const readLocalProductImages=cache(scanLocalProductImages);
