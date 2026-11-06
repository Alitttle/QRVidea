import {renderToString} from 'react-dom/server';
import {FAQPage, FAQSection} from './components';
export const renderHome = () => renderToString(<FAQSection/>);
export const renderPage = () => renderToString(<FAQPage/>);
