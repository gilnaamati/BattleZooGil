var p = argument0
var d = 100000000
var nearest_p = -1;

with obj_cube_2
{
    if self.id != p
    {
        my_d = point_distance(p.x,p.y,x,y) - size/2 - p.size/2
        if my_d < d
        {
            d = my_d
            nearest_p = self.id
        }   
    }
}

return nearest_p;