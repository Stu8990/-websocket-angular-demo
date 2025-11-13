// server-ws.js
const WebSocket = require('ws')

// Contadores globales
let messageCount = 0
let connectedUsers = 0
let disconnectedUsers = 0

const wss = new WebSocket.Server({ port: 8081 }, () => {
	console.log('WebSocket server listening on ws://localhost:8081')
})

// Función para enviar estadísticas a todos los clientes
function broadcastStats() {
	const stats = JSON.stringify({
		type: 'stats',
		payload: {
			messageCount,
			connectedUsers,
			disconnectedUsers,
		},
	})

	wss.clients.forEach((client) => {
		if (client.readyState === WebSocket.OPEN) {
			client.send(stats)
		}
	})
}

wss.on('connection', (ws, req) => {
	console.log('Client connected')

	// Incrementar usuarios conectados
	connectedUsers++
	console.log(`Usuarios conectados: ${connectedUsers}`)

	// send welcome
	ws.send(
		JSON.stringify({ type: 'system', payload: { message: 'Bienvenido al WS de prueba' } })
	)

	// Enviar estadísticas al nuevo cliente
	broadcastStats()

	ws.on('message', (raw) => {
		// Incrementar contador de mensajes
		messageCount++
		console.log(`Total de mensajes: ${messageCount}`)
		console.log('Received message from client')
		let msg
		try {
			msg = JSON.parse(raw)
		} catch (e) {
			msg = { type: 'text', payload: raw.toString() }
		}

		// Determine broadcast structure based on message type
		let broadcast
		if (msg.type === 'file') {
			broadcast = JSON.stringify({
				type: 'broadcast',
				messageType: 'file',
				payload: {
					from: 'user',
					fileName: msg.payload.fileName,
					fileSize: msg.payload.fileSize,
					fileType: msg.payload.fileType,
					fileData: msg.payload.fileData,
					receivedAt: Date.now(),
				},
			})
		} else {
			// Handle text messages properly
			let messageText = ''
			if (typeof msg.payload === 'string') {
				messageText = msg.payload
			} else if (msg.payload && msg.payload.text) {
				messageText = msg.payload.text
			} else if (msg.payload && msg.payload.message) {
				messageText = msg.payload.message
			} else {
				messageText = String(msg.payload)
			}

			broadcast = JSON.stringify({
				type: 'broadcast',
				messageType: 'text',
				payload: {
					from: 'user',
					message: messageText,
					text: messageText, // Include both for compatibility
					receivedAt: Date.now(),
				},
			})
		}

		wss.clients.forEach((client) => {
			if (client.readyState === WebSocket.OPEN) {
				client.send(broadcast)
			}
		})

		// Enviar estadísticas actualizadas después del broadcast
		broadcastStats()
	})

	ws.on('close', () => {
		console.log('Client disconnected')

		// Decrementar usuarios conectados e incrementar desconectados
		connectedUsers--
		disconnectedUsers++
		console.log(`Usuarios conectados: ${connectedUsers}`)
		console.log(`Usuarios desconectados (total): ${disconnectedUsers}`)

		// Enviar estadísticas actualizadas
		broadcastStats()
	})

	ws.on('error', (err) => {
		console.error('WS Error:', err)
	})
})
