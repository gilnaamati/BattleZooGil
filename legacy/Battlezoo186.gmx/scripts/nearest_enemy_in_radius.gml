var m = argument0;
var enemy_obj = argument1;
var radius = argument2;
var distance = 100000000000000000000000
var target = -1;

if (instance_exists(enemy_obj))
{
    with enemy_obj
    {  
        if team != m.team
        {      
            var my_dist =  point_distance(x,y,m.x,m.y)
            if my_dist < distance
            {           
                distance = my_dist;
                if my_dist < radius //&& cloaked = false
                {              
                    target = self.id;
                }
            }
        }
    }
}

return target;