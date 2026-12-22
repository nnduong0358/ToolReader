import { describe, it, expect } from 'vitest';
import { parseRoute } from '../../src/app/routes';
describe('routes', () => { it('handles local reader links', () => { expect(parseRoute('/')).toEqual({page:'library'}); expect(parseRoute('/read/a%20b')).toEqual({page:'reader',documentId:'a b'}); expect(parseRoute('/drive')).toEqual({page:'drive'}); }); });
