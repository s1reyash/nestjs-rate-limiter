import { ExecutionContext, HttpException, HttpStatus } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { RLWrapperBlackAndWhite } from 'rate-limiter-flexible'
import { RateLimiterGuard } from './rate-limiter.guard'

function createMockContext(ip = '127.0.0.1'): ExecutionContext {
	const setHeader = jest.fn()
	const request = { ip, headers: {} }
	const response = { header: setHeader, setHeader }
	return {
		getHandler: () => (() => {}),
		getClass: () => class {},
		getType: () => 'http',
		switchToHttp: () => ({
			getRequest: () => request,
			getResponse: () => response
		})
	} as unknown as ExecutionContext
}

describe('RateLimiterGuard', () => {
	it('should be defined', () => {
		const reflector = new Reflector()
		const guard = new RateLimiterGuard({ type: 'Memory', points: 2, duration: 60 }, reflector)
		expect(guard).toBeDefined()
	})

	it('should create and cache a RateLimiterMemory instance', async () => {
		const reflector = new Reflector()
		const guard = new RateLimiterGuard({ type: 'Memory', points: 2, duration: 60, keyPrefix: 'test-cache' }, reflector)
		const first = await guard.getRateLimiter()
		const second = await guard.getRateLimiter()
		expect(first).toBeInstanceOf(RLWrapperBlackAndWhite)
		expect(second).toBeInstanceOf(RLWrapperBlackAndWhite)
	})

	it('should allow requests within the rate limit and throw 429 when exceeded', async () => {
		const reflector = { get: jest.fn().mockReturnValue(undefined) } as unknown as Reflector
		const guard = new RateLimiterGuard({ type: 'Memory', points: 1, duration: 60, keyPrefix: 'test-limit' }, reflector)
		const ctx = createMockContext('10.0.0.1')

		await expect(guard.canActivate(ctx)).resolves.toBe(true)
		await expect(guard.canActivate(ctx)).rejects.toThrow(HttpException)
		try {
			await guard.canActivate(ctx)
		} catch (err) {
			expect((err as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS)
		}
	})
})
