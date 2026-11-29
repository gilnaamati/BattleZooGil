var myself = argument0;
var pusher = argument1;

myself.push_factor = 0

with pusher //calculate push
    {
        if has_push = true
            {
            
            dist = point_distance(myself.x,myself.y,x,y); //calculate distance
            var s_dist = dist - size/2; // subtract planet radius from distance
                if s_dist < push_range 
                    {
                    //myself.space_down_time = 15;
                    myself.new_push_factor = (push_range - s_dist) / push_range
                    myself.current_pusher = self.id;
                        if myself.new_push_factor > 1
                        {
                        myself.new_push_factor = 1;
                        }
                        if dist < 2
                        {
                        dist = 2;
                        }
                        
                    var r_pull = mass/dist 
                    var pull_dir = point_direction(myself.x,myself.y,x,y);
                    var x_pull_vec = lengthdir_x(r_pull, pull_dir);
                    var y_pull_vec = lengthdir_y(r_pull, pull_dir);
                    
                    myself.x_new_vec = x_pull_vec;
                    myself.y_new_vec = y_pull_vec;
                    myself.push_factor = myself.new_push_factor;   

                    }
            } 
    
    }