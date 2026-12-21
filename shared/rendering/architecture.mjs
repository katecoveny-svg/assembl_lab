// Local building coordinates are metres. Keep a narrow shadow gap's energy
// as it becomes subpixel, then fade it before neighbouring repeats overlap.
// Pass continuous position derivatives to avoid seams at panel boundaries.
export const architecturalDetail = /* glsl */ `
  float assemblGap(float distanceToEdge, float width, float pixel) {
    float halfPixel = max(.00005,.5*pixel);
    float halfWidth = .5*width;
    float hi = min(distanceToEdge+halfPixel, halfWidth);
    float lo = max(distanceToEdge-halfPixel, -halfWidth);
    return max(0.,hi-lo)/(2.*halfPixel);
  }
  float assemblJoint(float axis, float pitch, float width) {
    float footprint=fwidth(axis);
    float offset=mod(axis+pitch*.5,pitch)-pitch*.5;
    float recess=assemblGap(offset,width,footprint);
    float arris=assemblGap(offset-width*.83,width*.66,footprint);
    return (recess-.31*arris)*(1.-smoothstep(.16,.44,footprint/pitch));
  }
  float assemblContact(float distanceToEdge) {
    float d=abs(distanceToEdge);
    return .24*exp(-d*38.)+.14*exp(-d*5.5);
  }
`
