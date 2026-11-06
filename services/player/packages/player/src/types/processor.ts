export type RequiredWidthOrHeight = {
  width: number | string;
  height?:  number | string;
} | {
  width?:  number | string;
  height: number | string;
} | {
  width:  number | string;
  height:  number | string;
};
