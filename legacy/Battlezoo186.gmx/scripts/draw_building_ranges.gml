var m = argument0
var range = 50;

with obj_planet_structure
{
if distance_to_object(m) < range
    {
    draw_set_alpha(0.2);
    draw_circle(x,y,structure_radius,true);
    draw_set_alpha(1);
    //draw_circle(x,y,distance_to_point(m.x,m.y),true);
    }

}