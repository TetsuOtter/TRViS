/** Material Icons from the @material-design-icons/svg package (Apache-2.0); its LICENSE ships in the app's licenses list. */
import menu from '@material-design-icons/svg/filled/format_list_bulleted.svg';
import home from '@material-design-icons/svg/filled/home.svg';
import settings from '@material-design-icons/svg/filled/settings.svg';
import server from '@material-design-icons/svg/filled/dns.svg';
import scan from '@material-design-icons/svg/filled/qr_code_scanner.svg';
import file from '@material-design-icons/svg/filled/description.svg';
import demo from '@material-design-icons/svg/filled/science.svg';
import warning from '@material-design-icons/svg/filled/warning.svg';
import chevronRight from '@material-design-icons/svg/filled/chevron_right.svg';
import close from '@material-design-icons/svg/filled/close.svg';
import darkMode from '@material-design-icons/svg/filled/dark_mode.svg';
import lightMode from '@material-design-icons/svg/filled/light_mode.svg';
import arrowBack from '@material-design-icons/svg/filled/arrow_back.svg';
import arrowBackIos from '@material-design-icons/svg/filled/chevron_left.svg';
import expandLess from '@material-design-icons/svg/filled/expand_less.svg';
import expandMore from '@material-design-icons/svg/filled/expand_more.svg';
import locationOn from '@material-design-icons/svg/filled/location_on.svg';
import marker from '@material-design-icons/svg/filled/crop_5_4.svg';
import stop from '@material-design-icons/svg/filled/block.svg';
import play from '@material-design-icons/svg/filled/play_circle_outline.svg';
import minimize from '@material-design-icons/svg/filled/minimize.svg';

const svgs = { menu, home, settings, server, scan, file, demo, warning, chevronRight, close, darkMode, lightMode, arrowBack, arrowBackIos, expandLess, expandMore, locationOn, marker, stop, play, minimize } as const;

export type IconName = keyof typeof svgs;

const markup = (svg: string) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return <svg className={className ? `trvis-icon ${className}` : 'trvis-icon'} data-icon={name} viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: markup(svgs[name]) }} />;
}
