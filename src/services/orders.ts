import {createHash, randomBytes} from 'node:crypto';
import {Prisma, type PrismaClient} from '@/generated/prisma/client';
import {checkoutSchema} from '@/lib/validation';
import {fromMinor, toMinor} from '@/lib/money';
import {makeTrackingToken,tokenHash} from '@/lib/tracking-token';
import {notify} from './notifications';
import {priceLine,quantityLimit} from '@/lib/pricing';
import {syncStockAlert} from './inventory';
export class OrderError extends Error {}
export function orderKey(session: string, key: string) { return createHash('sha256').update(`${session}:${key}`).digest('hex'); }
export async function createOrder(db: PrismaClient, input: unknown, session: string) {
  const result = checkoutSchema.safeParse(input); if (!result.success) throw new OrderError('INVALID_INPUT');
  const data = result.data; const key = orderKey(session, data.idempotencyKey);
  const trackingToken=makeTrackingToken(key);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.$transaction(async tx => {
        const existing = await tx.order.findUnique({where: {idempotencyKey: key}, select: {reference: true, idempotencyKey: true}});
        if (existing) return {...existing,trackingToken};
        const settings = await tx.storeSettings.findUnique({where: {id: 'store'}});
        const offline=data.paymentMethod==='ARRANGED';
        if (settings?.orderingEnabled===false||(!offline&&(!settings||settings.deliveryCharge===null||!Array.isArray(settings.deliveryRegions)||!settings.deliveryRegions.length))) throw new OrderError('UNAVAILABLE');
        const deliveryPending=offline&&settings?.deliveryCharge==null,shippingCharge=settings?.deliveryCharge??new Prisma.Decimal(0);
        const account=data.paymentMethod==='ARRANGED'?null:await tx.paymentAccount.findUnique({where:{method:data.paymentMethod}});
        if(data.paymentMethod!=='ARRANGED'&&(!account?.enabled||!account.accountNumber||!account.accountName||!account.instructionsEn||!account.instructionsUr))throw new OrderError('UNAVAILABLE');
        if (Array.isArray(settings?.deliveryRegions)&&settings.deliveryRegions.length&&!settings.deliveryRegions.some(city => typeof city === 'string' && city.trim().toLocaleLowerCase() === data.city.toLocaleLowerCase())) throw new OrderError('REGION_UNAVAILABLE');
        const variants = await tx.productVariant.findMany({where: {id: {in: data.items.map(i => i.variantId)}, isActive: true, product: {isActive: true, archivedAt: null, category: {isActive: true, archivedAt: null}}}, include: {product: {include:{images:{where:{archivedAt:null},orderBy:[{isPrimary:"desc"},{sortOrder:"asc"}]},discounts:{where:{enabled:true}}}}}});
        let subtotal = 0n,discountAmount=0n;
        const pricedAt=Date.now();
        const snapshots = [];
        for (const line of [...data.items].sort((a,b) => a.variantId.localeCompare(b.variantId))) {
          const v = variants.find(v => v.id === line.variantId);
          if (!v || v.price===null || ![25,50].includes(v.weightKg) || quantityLimit(v.stockBags,v.purchaseLimit) < line.quantity || toMinor(v.price.toFixed(2)) <= 0n) throw new OrderError('STOCK_CHANGED');
          const pricing=priceLine(v.price.toFixed(2),line.quantity,v.productId,v.id,(v.product.discounts||[]).map(d=>({...d,value:d.value.toFixed(2),startsAt:d.startsAt?.toISOString()??null,endsAt:d.endsAt?.toISOString()??null})),pricedAt);
          subtotal+=pricing.subtotal;discountAmount+=pricing.discount;
          const gallery=v.product.images?.filter(i=>i.packagingWeightKg===v.weightKg||i.variantId===v.id||(!i.variantId&&i.packagingWeightKg===null))||[];const photo=gallery.find(i=>i.url===line.imageUrl)||gallery.find(i=>i.packagingWeightKg===v.weightKg||i.variantId===v.id)||gallery[0];
          snapshots.push({imageUrlSnapshot:photo?.url,imageIllustrativeSnapshot:photo?.isIllustrative,variantId: v.id, nameEn: v.product.nameEn, nameUr: v.product.nameUr, sku: v.sku, weightKg: v.weightKg, bagQuantity: line.quantity, unitPrice: v.price, discountAmount:new Prisma.Decimal(pricing.discountText),discountIdSnapshot:pricing.applied?.id,discountNameEn:pricing.applied?.nameEn,discountNameUr:pricing.applied?.nameUr,discountType:pricing.applied?.type,discountValue:pricing.applied?new Prisma.Decimal(pricing.applied.value):undefined,lineTotal: new Prisma.Decimal(pricing.totalText)});
        }
        const total = subtotal - discountAmount + toMinor(shippingCharge.toFixed(2));
        if (fromMinor(total) !== data.acceptedTotal) throw new OrderError('PRICE_CHANGED');
        // Conditional decrements prevent overselling; the transaction rolls back every change on failure.
        for (const line of snapshots) {
          const updated = await tx.productVariant.updateMany({where: {id: line.variantId, isActive: true, stockBags: {gte: line.bagQuantity}}, data: {stockBags: {decrement: line.bagQuantity},reservedBags:{increment:line.bagQuantity}}});
          if (updated.count !== 1) throw new OrderError('STOCK_CHANGED');
          await syncStockAlert(tx,line.variantId);
        }
        const reference = `MJ-${randomBytes(10).toString('hex').toUpperCase()}`;
        const instructions=(text:string)=>account?`${account.providerName}\n${account.accountName}\n${account.accountNumber}\n${text}`:null;
        const order = await tx.order.create({data: {reference, idempotencyKey: key, trackingTokenHash:tokenHash(trackingToken),reservationExpiresAt:new Date(Date.now()+(settings?.reservationHours||24)*3600000),paymentAccountId:account?.id,paymentInstructionsEn:account?instructions(account.instructionsEn):null,paymentInstructionsUr:account?instructions(account.instructionsUr):null,customerName: data.customerName, phone: data.phone.startsWith('03') ? `+92${data.phone.slice(1)}` : data.phone, city: data.city, deliveryAddress: data.deliveryAddress, areaLandmark: data.areaLandmark || null, note: data.note || null, addressReviewedAt: new Date(), subtotal: new Prisma.Decimal(fromMinor(subtotal)), discountAmount:new Prisma.Decimal(fromMinor(discountAmount)), shippingCharge,deliveryPending, total: new Prisma.Decimal(fromMinor(total)), paymentMethod: data.paymentMethod, status: 'PENDING', stockDeductedAt: new Date(), items: {create: snapshots}}, select: {id: true, reference: true, idempotencyKey: true}});
        await tx.stockMovement.createMany({data: snapshots.map(s => ({variantId: s.variantId, quantity: -s.bagQuantity, reason: 'ORDER' as const,movementType:'RESERVATION' as const,physicalDelta:0,orderId: order.id}))});
        await tx.orderStatusEvent.create({data:{orderId:order.id,toStatus:'PENDING',reason:'ORDER_SUBMITTED'}});
        await notify(tx,order.id,'NEW_ORDER',`new:${order.id}`,true);
        return {reference: order.reference, idempotencyKey: order.idempotencyKey,trackingToken};
      }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000, maxWait: 5000});
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
      if (code === 'P2002') { const existing = await db.order.findUnique({where: {idempotencyKey: key}, select: {reference: true, idempotencyKey: true}}); if (existing) return {...existing,trackingToken}; }
      if (code === 'P2034' && attempt < 2) continue;
      throw error;
    }
  }
  throw new OrderError('TRY_AGAIN');
}
