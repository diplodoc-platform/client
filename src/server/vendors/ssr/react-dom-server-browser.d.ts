// React 18 declares both SSR writers in react-dom/server, but exposes
// its Web Streams writer through a separate runtime entry in Node.
declare module 'react-dom/server.browser' {
    export {renderToReadableStream} from 'react-dom/server';
}
