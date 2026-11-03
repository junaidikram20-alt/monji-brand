import {describe,it,expect} from 'vitest';
import {parseOwnerInput,confirmOwnerPassword} from '../../src/lib/owner-input';
const fixture={name:'Fixture Owner',email:'fixture@example.test',password:'Fixture-only-password-123!'};
describe('private owner validation',()=>{
  it.each(['Ab','A'.repeat(100),'  Fixture Owner  ','اسامہ قاسم'])('accepts valid display names',name=>{expect(parseOwnerInput({...fixture,name}).name).toBe(name.trim());});
  it.each(['',' ','A','A'.repeat(101)])('rejects invalid names without returning submitted values',name=>{expect(()=>parseOwnerInput({...fixture,name})).toThrow('INVALID_OWNER_NAME');});
  it.each(['owner@example.test','Owner+private@Example.com','  owner@example.test  '])('accepts and normalizes valid emails',email=>{expect(parseOwnerInput({...fixture,email}).email).toBe(email.trim().toLowerCase());});
  it.each(['','owner','owner@','@example.test','owner @example.test'])('rejects invalid emails',email=>{expect(()=>parseOwnerInput({...fixture,email})).toThrow('INVALID_OWNER_EMAIL');});
  it.each([16,128])('accepts password boundary %i',length=>{expect(parseOwnerInput({...fixture,password:'X'.repeat(length)}).password).toHaveLength(length);});
  it.each([0,15,129])('rejects password length %i',length=>{expect(()=>parseOwnerInput({...fixture,password:'X'.repeat(length)})).toThrow('INVALID_OWNER_PASSWORD');});
  it('preserves password spaces and compares confirmation exactly',()=>{const password='  Fixture-password  ';expect(parseOwnerInput({...fixture,password}).password).toBe(password);expect(()=>confirmOwnerPassword(password,password)).not.toThrow();expect(()=>confirmOwnerPassword(password,password.trim())).toThrow('PASSWORD_MISMATCH');});
});
