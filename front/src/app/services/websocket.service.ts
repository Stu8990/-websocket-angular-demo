// src/app/services/websocket.service.ts
import { Injectable, OnDestroy } from '@angular/core'
import { webSocket, WebSocketSubject } from 'rxjs/webSocket'
import { Observable, Subject, Subscription } from 'rxjs'

export interface WSMessage {
	type?: string
	messageType?: string
	payload?: any
}

@Injectable({
	providedIn: 'root',
})
export class WebsocketService implements OnDestroy {
	private WS_URL = 'ws://localhost:8081'
	private socket$?: WebSocketSubject<WSMessage>
	private connectionStatus$ = new Subject<boolean>()
	private incoming$ = new Subject<WSMessage>()
	private reconnectInterval = 3000
	private manualClose = false
	private sub?: Subscription
	private reconnectTimeout?: any

	public messages$(): Observable<WSMessage> {
		return this.incoming$.asObservable()
	}

	public status$(): Observable<boolean> {
		return this.connectionStatus$.asObservable()
	}

	constructor() {
		this.connect()
	}

	private connect() {
		// Limpiar timeout de reconexión si existe
		if (this.reconnectTimeout) {
			clearTimeout(this.reconnectTimeout)
			this.reconnectTimeout = undefined
		}

		// Limpiar conexión anterior si existe
		if (this.sub) {
			this.sub.unsubscribe()
		}
		if (this.socket$) {
			this.socket$.complete()
		}

		this.manualClose = false
		this.socket$ = webSocket<WSMessage>({
			url: this.WS_URL,
			openObserver: {
				next: () => {
					console.log('[WS] Connected')
					this.connectionStatus$.next(true)
				},
			},
			closeObserver: {
				next: () => {
					console.log('[WS] Disconnected')
					this.connectionStatus$.next(false)
					if (!this.manualClose) this.tryReconnect()
				},
			},
		})

		this.sub = this.socket$
			.subscribe(
				(msg) => {
					this.incoming$.next(msg)
				},
				(err) => {
					console.error('[WS] subscription error', err)
					this.connectionStatus$.next(false)
					if (!this.manualClose) this.tryReconnect()
				}
			)
	}

	private tryReconnect() {
		// Evitar múltiples timeouts de reconexión
		if (this.reconnectTimeout) {
			return
		}

		this.reconnectTimeout = setTimeout(() => {
			if (!this.manualClose) {
				this.connect()
			}
		}, this.reconnectInterval)
	}

	public send(msg: WSMessage) {
		try {
			if (this.socket$) {
				this.socket$.next(msg)
			} else {
				console.warn('[WS] socket not ready')
			}
		} catch (e) {
			console.error('[WS] send error', e)
		}
	}

	public close() {
		this.manualClose = true

		// Cancelar cualquier reconexión pendiente
		if (this.reconnectTimeout) {
			clearTimeout(this.reconnectTimeout)
			this.reconnectTimeout = undefined
		}

		if (this.socket$) {
			this.socket$.complete()
		}
		this.connectionStatus$.next(false)
		if (this.sub) this.sub.unsubscribe()
	}

	ngOnDestroy(): void {
		this.close()
		this.incoming$.complete()
		this.connectionStatus$.complete()
	}
}
