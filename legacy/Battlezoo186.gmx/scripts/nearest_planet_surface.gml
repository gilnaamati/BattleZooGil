    var m = argument0
    var d = 1000000
    var p = m;

with m
{   
    with obj_cube_2
        {
            if (distance_to_object(m) - size/2) <= d
                {
                d = (distance_to_object(m) - size/2)
                p = self.id
                }           
        } 
}

return p;