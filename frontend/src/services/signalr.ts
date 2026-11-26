import * as signalR from '@microsoft/signalr';

let connection: signalR.HubConnection | null = null;
let startPromise: Promise<signalR.HubConnection> | null = null;

const getHubUrl = () => {
  return '/hubs/queue';
};

export const getSignalRConnection = (): signalR.HubConnection => {
  if (!connection) {
    connection = new signalR.HubConnectionBuilder()
      .withUrl(getHubUrl(), {
        accessTokenFactory: () => localStorage.getItem('queueless_token') || '',
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();
  }
  return connection;
};

export const resetSignalRConnection = async (): Promise<void> => {
  if (connection) {
    try {
      await connection.stop();
    } catch (_) {}
    connection = null;
    startPromise = null;
  }
};

export const startSignalR = async (): Promise<signalR.HubConnection> => {
  const conn = getSignalRConnection();

  if (conn.state === signalR.HubConnectionState.Connected) {
    return conn;
  }

  if (startPromise) {
    return startPromise;
  }

  startPromise = (async () => {
    try {
      if (conn.state === signalR.HubConnectionState.Disconnected) {
        await conn.start();
        console.log('SignalR connected successfully.');
      } else if (conn.state === signalR.HubConnectionState.Connecting) {
        while (conn.state === signalR.HubConnectionState.Connecting) {
          await new Promise((r) => setTimeout(r, 50));
        }
      }
    } catch (err) {
      console.error('SignalR start error:', err);
    } finally {
      startPromise = null;
    }
    return conn;
  })();

  return startPromise;
};
